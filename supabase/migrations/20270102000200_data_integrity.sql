-- Ketepatan data (Fasa C, PRD v2.33, 2 Januari 2027). Selamat dijalankan semula.
-- 1. Tempahan pending yang sudah tamat: bahagian pending ditolak automatik dalam run_maintenance,
--    status dikira semula ikut BR7, notifikasi booking_rejected. decide_section tolak keputusan
--    selepas end_at (RAC_EXPIRED).
-- 2. Resource yang ada tempahan akan datang atau peralatan belum dipulangkan tidak boleh
--    ditukar kepada inactive atau dipadam (RAC_RESOURCE_IN_USE:<bilangan>).

-- ---------------------------------------------------------------------------
-- 1a. approval_sections.auto_rejected: keputusan sistem tanpa Admin
-- ---------------------------------------------------------------------------
alter table public.approval_sections
  add column if not exists auto_rejected boolean not null default false;

alter table public.approval_sections drop constraint if exists approval_sections_decided;
alter table public.approval_sections
  add constraint approval_sections_decided check (
    status = 'pending' or (decided_at is not null and (decided_by is not null or auto_rejected))
  );

alter table public.approval_sections drop constraint if exists approval_sections_auto_rejected_shape;
alter table public.approval_sections
  add constraint approval_sections_auto_rejected_shape check (
    not auto_rejected or (status = 'rejected' and decided_by is null)
  );

-- ---------------------------------------------------------------------------
-- 1b. decide_section(): salinan 20261223000300_split_admin_roles.sql + semakan end_at
-- ---------------------------------------------------------------------------
create or replace function public.decide_section(p_section_id uuid, p_decision text, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_section public.approval_sections%rowtype;
  v_reservation public.reservations%rowtype;
  v_part_ms text;
  v_part_en text;
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  if p_decision is null or p_decision not in ('approved', 'rejected') then
    raise exception 'RAC_INVALID';
  end if;
  if p_decision = 'rejected' and v_reason is null then
    raise exception 'RAC_REASON_REQUIRED';
  end if;

  select * into v_section from public.approval_sections where id = p_section_id for update;
  if not found then
    raise exception 'RAC_ALREADY_DECIDED';
  end if;
  -- PRD v2.25: Admin Bilik putuskan bahagian bilik, Admin IT putuskan bahagian equipment
  if (v_section.section_type = 'room' and not public.is_room_admin())
     or (v_section.section_type = 'equipment' and not public.is_it_admin()) then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  select * into v_reservation from public.reservations where id = v_section.reservation_id for update;
  if v_section.status <> 'pending' or v_reservation.status not in ('pending', 'approved') then
    raise exception 'RAC_ALREADY_DECIDED';
  end if;
  -- PRD v2.33: tempahan yang sudah tamat tidak boleh diputuskan lagi (ditolak automatik oleh run_maintenance)
  if v_reservation.end_at <= now() then
    raise exception 'RAC_EXPIRED';
  end if;

  update public.approval_sections
     set status = p_decision,
         decided_by = v_admin_id,
         decided_at = now(),
         rejection_reason = case when p_decision = 'rejected' then v_reason end
   where id = p_section_id;

  insert into public.activity_logs (actor_id, action, reservation_id, section_id)
  values (
    v_admin_id,
    case when p_decision = 'approved' then 'section_approved' else 'section_rejected' end,
    v_reservation.id,
    p_section_id
  );

  v_status := public.recalculate_reservation_status(v_reservation.id);

  v_part_ms := case when v_section.section_type = 'room' then 'bilik' else 'peralatan' end;
  v_part_en := case when v_section.section_type = 'room' then 'room' else 'equipment' end;
  if p_decision = 'approved' then
    perform public.rac_notify(
      v_reservation.requester_id, 'booking_approved', v_reservation.id, null,
      'Bahagian tempahan diluluskan', 'Booking section approved',
      v_reservation.reference_number || ': bahagian ' || v_part_ms || ' diluluskan.',
      v_reservation.reference_number || ': ' || v_part_en || ' section approved.'
    );
  else
    perform public.rac_notify(
      v_reservation.requester_id, 'booking_rejected', v_reservation.id, null,
      'Tempahan ditolak', 'Booking rejected',
      v_reservation.reference_number || ': bahagian ' || v_part_ms || ' ditolak. Sebab: ' || v_reason,
      v_reservation.reference_number || ': ' || v_part_en || ' section rejected. Reason: ' || v_reason
    );
    perform public.rac_release_reservation(v_reservation.id, v_section.section_type);
  end if;

  return v_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1c. run_maintenance(): salinan 20261226000100_maintenance_schedules.sql + tolak automatik
-- ---------------------------------------------------------------------------
create or replace function public.run_maintenance()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slot record;
  v_expired record;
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

  -- PRD v2.33: bahagian yang masih pending selepas tempahan tamat ditolak automatik.
  -- Bahagian yang sudah diluluskan kekal; status keseluruhan dikira semula ikut BR7.
  -- auto_rejected = true: tiada Admin, tidak dikira dalam purata masa kelulusan (FR10.2).
  for v_expired in
    select s.id as section_id, s.section_type, r.id as reservation_id, r.requester_id, r.reference_number
      from public.approval_sections s
      join public.reservations r on r.id = s.reservation_id
     where s.status = 'pending'
       and r.status = 'pending'
       and r.end_at <= now()
     order by r.id, s.section_type
       for update of s, r skip locked
  loop
    update public.approval_sections
       set status = 'rejected',
           auto_rejected = true,
           decided_by = null,
           decided_at = now(),
           rejection_reason = 'Tamat masa tanpa keputusan Admin'
     where id = v_expired.section_id;

    perform public.recalculate_reservation_status(v_expired.reservation_id);

    perform public.rac_notify(
      v_expired.requester_id, 'booking_rejected', v_expired.reservation_id, null,
      'Tempahan ditolak', 'Booking rejected',
      v_expired.reference_number || ': bahagian '
        || case when v_expired.section_type = 'room' then 'bilik' else 'peralatan' end
        || ' ditolak. Sebab: Tamat masa tanpa keputusan Admin',
      v_expired.reference_number || ': '
        || case when v_expired.section_type = 'room' then 'room' else 'equipment' end
        || ' section rejected. Reason: Expired without an Admin decision'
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
-- 2. Sekatan nyahaktif / padam resource
-- Dikira: tempahan pending atau approved yang belum tamat, bahagian jenis resource itu tidak
-- ditolak, dan tempahan dengan peralatan itu yang belum dipulangkan (return_status pending).
-- ---------------------------------------------------------------------------
create or replace function public.rac_resource_in_use(p_resource_type text, p_resource_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct ri.reservation_id)::int
    from public.reservation_items ri
    join public.reservations r on r.id = ri.reservation_id
   where ri.resource_type = p_resource_type
     and (case when p_resource_type = 'room' then ri.room_id else ri.equipment_id end) = p_resource_id
     and (
       (
         r.status in ('pending', 'approved')
         and r.end_at > now()
         and exists (
           select 1 from public.approval_sections s
            where s.reservation_id = r.id
              and s.section_type = p_resource_type
              and s.status <> 'rejected'
         )
       )
       or (ri.resource_type = 'equipment' and ri.return_status = 'pending')
     );
$$;

create or replace function public.rac_block_resource_deactivation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text := case when tg_table_name = 'rooms' then 'room' else 'equipment' end;
  v_count int;
begin
  if tg_op = 'UPDATE' then
    if new.status <> 'inactive' or old.status = 'inactive' then
      return new;
    end if;
  end if;
  v_count := public.rac_resource_in_use(v_type, old.id);
  if v_count > 0 then
    raise exception 'RAC_RESOURCE_IN_USE:%', v_count;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists rooms_block_deactivation on public.rooms;
create trigger rooms_block_deactivation
  before update of status or delete on public.rooms
  for each row execute function public.rac_block_resource_deactivation();

drop trigger if exists equipments_block_deactivation on public.equipments;
create trigger equipments_block_deactivation
  before update of status or delete on public.equipments
  for each row execute function public.rac_block_resource_deactivation();

revoke execute on function public.rac_resource_in_use(text, uuid) from public, anon, authenticated;
revoke execute on function public.rac_block_resource_deactivation() from public, anon, authenticated;
revoke execute on function public.decide_section(uuid, text, text) from public, anon;
revoke execute on function public.run_maintenance() from public, anon;
grant execute on function public.decide_section(uuid, text, text) to authenticated;
grant execute on function public.run_maintenance() to authenticated;
grant execute on all functions in schema public to service_role;
