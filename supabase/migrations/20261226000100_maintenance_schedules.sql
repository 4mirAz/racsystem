-- PRD v2.26 (FR8.6): jadual penyelenggaraan bilik dan peralatan.
--   Admin Bilik jadualkan bilik, Admin IT jadualkan peralatan (seluruh jenis, semua unit).
--   Tempoh penyelenggaraan menyekat tempahan baharu (check_room_conflict, check_equipment_available),
--   tempahan sedia ada yang bertindih dibatalkan automatik dengan notifikasi kepada Staff,
--   dan status resource bertukar maintenance bila tempoh bermula, kembali active bila tamat.
-- Selamat dijalankan semula.

-- ---------------------------------------------------------------------------
-- maintenance_schedules
-- ---------------------------------------------------------------------------
create table if not exists public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  resource_type text not null check (resource_type in ('room', 'equipment')),
  room_id uuid references public.rooms (id),
  equipment_id uuid references public.equipments (id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  cancelled_bookings int not null default 0,
  created_by uuid not null references public.profiles (id),
  ended_by uuid references public.profiles (id),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint maintenance_schedules_resource_check check (
    (resource_type = 'room' and room_id is not null and equipment_id is null)
    or (resource_type = 'equipment' and equipment_id is not null and room_id is null)
  ),
  constraint maintenance_schedules_time_check check (end_at > start_at)
);

create index if not exists maintenance_schedules_room_idx
  on public.maintenance_schedules (room_id, start_at, end_at) where room_id is not null;
create index if not exists maintenance_schedules_equipment_idx
  on public.maintenance_schedules (equipment_id, start_at, end_at) where equipment_id is not null;
create index if not exists maintenance_schedules_status_idx
  on public.maintenance_schedules (status, start_at);

drop trigger if exists maintenance_schedules_set_updated_at on public.maintenance_schedules;
create trigger maintenance_schedules_set_updated_at
  before update on public.maintenance_schedules
  for each row execute function public.set_updated_at();

-- RLS: Admin baca sahaja. Tulis hanya melalui fungsi di bawah (tiada grant insert / update).
alter table public.maintenance_schedules enable row level security;
drop policy if exists maintenance_schedules_select_admin on public.maintenance_schedules;
create policy maintenance_schedules_select_admin on public.maintenance_schedules
  for select to authenticated
  using (public.is_admin());
grant select on public.maintenance_schedules to authenticated;
grant select, insert, update, delete on public.maintenance_schedules to service_role;

-- ---------------------------------------------------------------------------
-- Admin yang mengurus jenis resource ini (PRD v2.25): bilik Admin Bilik, peralatan Admin IT
-- ---------------------------------------------------------------------------
create or replace function public.rac_can_manage_resource_type(p_resource_type text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (p_resource_type = 'room' and public.is_room_admin())
      or (p_resource_type = 'equipment' and public.is_it_admin());
$$;

-- ---------------------------------------------------------------------------
-- rac_apply_maintenance_schedules(): mula dan tamat tempoh ikut masa sekarang.
--   scheduled -> in_progress bila start_at tiba: status resource active / damaged -> maintenance
--   in_progress -> completed bila end_at lepas: status maintenance -> active, jika tiada tempoh lain berjalan
--   scheduled yang sudah lepas sepenuhnya (tiada sesiapa buka sistem) -> completed terus
-- ---------------------------------------------------------------------------
create or replace function public.rac_apply_maintenance_schedules()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
begin
  update public.maintenance_schedules
     set status = 'completed', ended_at = end_at
   where status = 'scheduled' and end_at <= now();

  for v_row in
    update public.maintenance_schedules
       set status = 'in_progress'
     where status = 'scheduled' and start_at <= now() and end_at > now()
    returning resource_type, room_id, equipment_id
  loop
    if v_row.resource_type = 'room' then
      update public.rooms set status = 'maintenance'
       where id = v_row.room_id and status in ('active', 'damaged');
    else
      update public.equipments set status = 'maintenance'
       where id = v_row.equipment_id and status in ('active', 'damaged');
    end if;
  end loop;

  for v_row in
    update public.maintenance_schedules
       set status = 'completed', ended_at = end_at
     where status = 'in_progress' and end_at <= now()
    returning resource_type, room_id, equipment_id
  loop
    perform public.rac_restore_after_maintenance(v_row.resource_type, v_row.room_id, v_row.equipment_id);
  end loop;
end;
$$;

-- Kembalikan status active selepas tempoh tamat, jika tiada tempoh lain sedang berjalan
create or replace function public.rac_restore_after_maintenance(
  p_resource_type text,
  p_room_id uuid,
  p_equipment_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.maintenance_schedules
     where status = 'in_progress'
       and resource_type = p_resource_type
       and room_id is not distinct from p_room_id
       and equipment_id is not distinct from p_equipment_id
  ) then
    return;
  end if;
  if p_resource_type = 'room' then
    update public.rooms set status = 'active' where id = p_room_id and status = 'maintenance';
  else
    update public.equipments set status = 'active' where id = p_equipment_id and status = 'maintenance';
  end if;
end;
$$;

create or replace function public.check_room_conflict(
  p_room_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_exclude_reservation_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
      join public.approval_sections s
        on s.reservation_id = r.id and s.section_type = 'room'
     where ri.resource_type = 'room'
       and ri.room_id = p_room_id
       and r.status in ('pending', 'approved')
       and s.status <> 'rejected'
       and r.start_at < p_end
       and r.end_at > p_start
       and (p_exclude_reservation_id is null or r.id <> p_exclude_reservation_id)
  )
  or exists (
    -- BR10: slot dipegang untuk orang yang dimaklumkan / sudah claim, dalam tempoh 2 jam
    select 1
      from public.waiting_list w
     where w.resource_type = 'room'
       and w.room_id = p_room_id
       and w.status in ('notified', 'claimed')
       and w.expires_at > now()
       and w.desired_start_at < p_end
       and w.desired_end_at > p_start
       and w.user_id is distinct from (select auth.uid())
  )
  or exists (
    -- PRD v2.26: bilik dalam tempoh penyelenggaraan tidak boleh ditempah
    select 1
      from public.maintenance_schedules m
     where m.resource_type = 'room'
       and m.room_id = p_room_id
       and m.status in ('scheduled', 'in_progress')
       and m.start_at < p_end
       and m.end_at > p_start
  );
$$;

create or replace function public.check_equipment_available(
  p_equipment_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_exclude_reservation_id uuid default null
)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  -- PRD v2.26: peralatan dalam tempoh penyelenggaraan = 0 unit (seluruh jenis)
  select case when exists (
    select 1
      from public.maintenance_schedules m
     where m.resource_type = 'equipment'
       and m.equipment_id = p_equipment_id
       and m.status in ('scheduled', 'in_progress')
       and m.start_at < p_end
       and m.end_at > p_start
  ) then 0 else greatest(
    coalesce((select e.total_units from public.equipments e where e.id = p_equipment_id), 0)
    - coalesce((
        select sum(ri.quantity)
          from public.reservation_items ri
          join public.reservations r on r.id = ri.reservation_id
          join public.approval_sections s
            on s.reservation_id = r.id and s.section_type = 'equipment'
         where ri.resource_type = 'equipment'
           and ri.equipment_id = p_equipment_id
           and r.status in ('pending', 'approved')
           and s.status <> 'rejected'
           and ri.return_status <> 'returned'
           and r.start_at < p_end
           and (
             r.end_at > p_start
             or (ri.return_status = 'pending' and r.end_at <= now())
           )
           and (p_exclude_reservation_id is null or r.id <> p_exclude_reservation_id)
      ), 0)
    -- BR10: unit yang dipegang untuk orang yang dimaklumkan / sudah claim, dalam tempoh 2 jam
    - coalesce((
        select sum(w.desired_quantity)
          from public.waiting_list w
         where w.resource_type = 'equipment'
           and w.equipment_id = p_equipment_id
           and w.status in ('notified', 'claimed')
           and w.expires_at > now()
           and w.desired_start_at < p_end
           and w.desired_end_at > p_start
           and w.user_id is distinct from (select auth.uid())
      ), 0),
    0
  )::int end;
$$;

-- list_holdings: lajur is_maintenance ditambah, jadi fungsi dibuang dan dicipta semula
drop function if exists public.list_holdings(timestamptz, timestamptz);
create or replace function public.list_holdings(p_from timestamptz, p_to timestamptz)
returns table (
  item_id uuid,
  resource_type text,
  room_id uuid,
  equipment_id uuid,
  quantity int,
  return_status text,
  start_at timestamptz,
  end_at timestamptz,
  section_status text,
  is_mine boolean,
  reservation_id uuid,
  reference_number text,
  title text,
  requester_name text,
  requester_department text,
  is_maintenance boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer as (
    select (select auth.uid()) as id, public.is_admin() as is_admin
  )
  select * from (
    select
      ri.id,
      ri.resource_type,
      ri.room_id,
      ri.equipment_id,
      ri.quantity,
      ri.return_status,
      r.start_at,
      r.end_at,
      s.status,
      r.requester_id = v.id,
      case when v.is_admin or r.requester_id = v.id then r.id end,
      case when v.is_admin or r.requester_id = v.id then r.reference_number end,
      case when v.is_admin or r.requester_id = v.id then r.title end,
      case when v.is_admin or r.requester_id = v.id then p.full_name end,
      case when v.is_admin or r.requester_id = v.id then p.department end,
      false
    from public.reservation_items ri
    join public.reservations r on r.id = ri.reservation_id
    join public.approval_sections s
      on s.reservation_id = r.id and s.section_type = ri.resource_type
    join public.profiles p on p.id = r.requester_id
    cross join viewer v
    where v.id is not null
      and r.status in ('pending', 'approved')
      and s.status <> 'rejected'
      and r.start_at < p_to
      and (r.end_at > p_from or (ri.return_status = 'pending' and r.end_at <= now()))

    union all

    select
      w.id,
      w.resource_type,
      w.room_id,
      w.equipment_id,
      w.desired_quantity,
      'not_required',
      w.desired_start_at,
      w.desired_end_at,
      'pending',
      false,
      null::uuid,
      null::text,
      null::text,
      null::text,
      null::text,
      false
    from public.waiting_list w
    cross join viewer v
    where v.id is not null
      and w.status in ('notified', 'claimed')
      and w.expires_at > now()
      and w.user_id is distinct from v.id
      and w.desired_start_at < p_to
      and w.desired_end_at > p_from

    union all

    -- PRD v2.26: tempoh penyelenggaraan dipapar sebagai blok Maintenance, peralatan: semua unit
    select
      m.id,
      m.resource_type,
      m.room_id,
      m.equipment_id,
      case when m.resource_type = 'room' then 1 else coalesce(e.total_units, 0) end,
      'not_required',
      m.start_at,
      m.end_at,
      'pending',
      false,
      null::uuid,
      null::text,
      null::text,
      null::text,
      null::text,
      true
    from public.maintenance_schedules m
    left join public.equipments e on e.id = m.equipment_id
    cross join viewer v
    where v.id is not null
      and m.status in ('scheduled', 'in_progress')
      and m.start_at < p_to
      and m.end_at > p_from
  ) holdings
  order by 7, 1;
$$;

create or replace function public.run_maintenance()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot record;
begin
  if (select auth.uid()) is null then
    return;
  end if;

  -- PRD v2.26: tukar status resource ikut jadual penyelenggaraan
  perform public.rac_apply_maintenance_schedules();

  for v_slot in
    select distinct resource_type, room_id, equipment_id, desired_start_at, desired_end_at
      from public.waiting_list
     where status = 'notified' and expires_at <= now()
  loop
    perform public.process_waiting_list(
      v_slot.resource_type, v_slot.room_id, v_slot.equipment_id, v_slot.desired_start_at, v_slot.desired_end_at
    );
  end loop;

  update public.reservations r
     set status = 'completed'
   where r.status = 'approved'
     and r.end_at <= now()
     and not exists (
       select 1 from public.reservation_items ri
        where ri.reservation_id = r.id
          and ri.resource_type = 'equipment'
          and ri.return_status = 'pending'
     );
end;
$$;

-- ---------------------------------------------------------------------------
-- schedule_maintenance(): Admin jadualkan penyelenggaraan satu bilik atau satu jenis peralatan.
-- Tempahan aktif yang bertindih dibatalkan automatik (notifikasi booking_cancelled kepada Staff).
-- Pulangkan { id, cancelled }.
-- Kod ralat: RAC_NOT_ADMIN, RAC_INVALID, RAC_REASON_REQUIRED, RAC_MAINTENANCE_OVERLAP
-- ---------------------------------------------------------------------------
create or replace function public.schedule_maintenance(
  p_resource_type text,
  p_resource_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_start timestamptz := greatest(p_start, now());
  v_room_id uuid := case when p_resource_type = 'room' then p_resource_id end;
  v_equipment_id uuid := case when p_resource_type = 'equipment' then p_resource_id end;
  v_id uuid;
  v_reservation_id uuid;
  v_cancelled int := 0;
begin
  if p_resource_type is null or p_resource_type not in ('room', 'equipment') then
    raise exception 'RAC_INVALID';
  end if;
  if not public.rac_can_manage_resource_type(p_resource_type) then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  if v_reason is null then
    raise exception 'RAC_REASON_REQUIRED';
  end if;
  if char_length(v_reason) > 500 or p_start is null or p_end is null or p_end <= v_start then
    raise exception 'RAC_INVALID';
  end if;
  -- Resource mesti wujud dan bukan inactive (resource inactive sudah tidak boleh ditempah)
  if (p_resource_type = 'room'
        and not exists (select 1 from public.rooms where id = v_room_id and status <> 'inactive'))
     or (p_resource_type = 'equipment'
        and not exists (select 1 from public.equipments where id = v_equipment_id and status <> 'inactive')) then
    raise exception 'RAC_INVALID';
  end if;

  -- Kunci yang sama dengan create_reservations: tiada tempahan baharu menyelit semasa jadual disimpan
  perform pg_advisory_xact_lock(hashtext('rac_resource'), hashtext(p_resource_type || ':' || p_resource_id::text));

  if exists (
    select 1 from public.maintenance_schedules m
     where m.status in ('scheduled', 'in_progress')
       and m.room_id is not distinct from v_room_id
       and m.equipment_id is not distinct from v_equipment_id
       and m.start_at < p_end
       and m.end_at > v_start
  ) then
    raise exception 'RAC_MAINTENANCE_OVERLAP';
  end if;

  insert into public.maintenance_schedules (
    resource_type, room_id, equipment_id, start_at, end_at, reason, created_by
  )
  values (p_resource_type, v_room_id, v_equipment_id, v_start, p_end, v_reason, v_admin_id)
  returning id into v_id;

  -- Batal tempahan aktif yang bertindih. Slot yang dilepaskan tidak ditawarkan kepada waiting list
  -- kerana check_room_conflict / check_equipment_available kini nampak tempoh penyelenggaraan.
  for v_reservation_id in
    select r.id
      from public.reservations r
     where r.status in ('pending', 'approved')
       and r.end_at > now()
       and r.start_at < p_end
       and r.end_at > v_start
       and exists (
         select 1 from public.reservation_items ri
          where ri.reservation_id = r.id
            and ((p_resource_type = 'room' and ri.resource_type = 'room' and ri.room_id = v_room_id)
                 or (p_resource_type = 'equipment' and ri.resource_type = 'equipment'
                     and ri.equipment_id = v_equipment_id))
       )
     order by r.start_at
       for update
  loop
    perform public.rac_cancel_reservation(
      v_reservation_id, v_admin_id, 'Penyelenggaraan / Maintenance: ' || v_reason
    );
    v_cancelled := v_cancelled + 1;
  end loop;

  update public.maintenance_schedules set cancelled_bookings = v_cancelled where id = v_id;

  insert into public.activity_logs (actor_id, action, details)
  values (v_admin_id, 'maintenance_scheduled', jsonb_build_object(
    'maintenance_id', v_id, 'resource_type', p_resource_type, 'resource_id', p_resource_id,
    'start_at', v_start, 'end_at', p_end, 'cancelled_count', v_cancelled
  ));

  -- Tempoh yang bermula sekarang terus tukar status resource
  perform public.rac_apply_maintenance_schedules();

  return jsonb_build_object('id', v_id, 'cancelled', v_cancelled);
end;
$$;

-- ---------------------------------------------------------------------------
-- end_maintenance(): batal jadual yang belum bermula, atau tamatkan awal tempoh yang sedang berjalan.
-- Tempahan yang telah dibatalkan tidak dipulihkan. Pulangkan status baharu.
-- ---------------------------------------------------------------------------
create or replace function public.end_maintenance(p_maintenance_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_row public.maintenance_schedules%rowtype;
  v_status text;
begin
  select * into v_row from public.maintenance_schedules where id = p_maintenance_id for update;
  if not found or not public.rac_can_manage_resource_type(v_row.resource_type) then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  if v_row.status not in ('scheduled', 'in_progress') then
    raise exception 'RAC_INVALID';
  end if;

  v_status := case when v_row.status = 'scheduled' then 'cancelled' else 'completed' end;
  update public.maintenance_schedules
     set status = v_status,
         ended_at = now(),
         ended_by = v_admin_id,
         end_at = case when v_status = 'completed' then greatest(least(end_at, now()), start_at + interval '1 minute') else end_at end
   where id = p_maintenance_id;

  if v_row.status = 'in_progress' then
    perform public.rac_restore_after_maintenance(v_row.resource_type, v_row.room_id, v_row.equipment_id);
  end if;

  insert into public.activity_logs (actor_id, action, details)
  values (v_admin_id, 'maintenance_ended', jsonb_build_object(
    'maintenance_id', p_maintenance_id, 'resource_type', v_row.resource_type,
    'resource_id', coalesce(v_row.room_id, v_row.equipment_id), 'status', v_status
  ));
  return v_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak laksana
-- ---------------------------------------------------------------------------
revoke execute on function public.rac_can_manage_resource_type(text) from public, anon;
revoke execute on function public.rac_apply_maintenance_schedules() from public, anon, authenticated;
revoke execute on function public.rac_restore_after_maintenance(text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.schedule_maintenance(text, uuid, timestamptz, timestamptz, text) from public, anon;
revoke execute on function public.end_maintenance(uuid) from public, anon;
revoke execute on function public.list_holdings(timestamptz, timestamptz) from public, anon;
grant execute on function public.rac_can_manage_resource_type(text) to authenticated;
grant execute on function public.schedule_maintenance(text, uuid, timestamptz, timestamptz, text) to authenticated;
grant execute on function public.end_maintenance(uuid) to authenticated;
grant execute on function public.list_holdings(timestamptz, timestamptz) to authenticated;
grant execute on all functions in schema public to service_role;

-- Semakan: patut pulangkan 0 baris (jadual baharu, belum ada jadual penyelenggaraan)
select id, resource_type, status from public.maintenance_schedules limit 5;
