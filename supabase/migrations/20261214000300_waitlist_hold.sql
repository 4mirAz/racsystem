-- Pembaikan BR10 / FR5.3 / FR5.4: slot yang dibuka kepada orang pertama dalam waiting list mesti
-- DIPEGANG untuknya selama 2 jam. Sebelum ini check_room_conflict dan check_equipment_available
-- hanya kira tempahan aktif, jadi orang lain masih boleh menempah slot yang sama dalam tempoh claim.
--
-- Pegangan (hold) = entri waiting_list berstatus notified atau claimed yang belum tamat (expires_at > now()).
-- Pegangan milik pemanggil sendiri (auth.uid()) dikecualikan supaya orang yang claim boleh menempah.
-- create_reservations sudah memanggil kedua-dua fungsi ini, jadi semakan di server berkuat kuasa
-- tanpa mengubah create_reservations. Ralat kekal RAC_CONFLICT, jadi Staff lain nampak mesej
-- konflik dan boleh masuk waiting list (FR5.1).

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
  select greatest(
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
  )::int;
$$;

revoke execute on function public.check_room_conflict(uuid, timestamptz, timestamptz, uuid) from public, anon;
revoke execute on function public.check_equipment_available(uuid, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.check_room_conflict(uuid, timestamptz, timestamptz, uuid) to authenticated;
grant execute on function public.check_equipment_available(uuid, timestamptz, timestamptz, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- list_holdings(): sama seperti 20261209000100, ditambah slot yang dipegang untuk waiting list.
-- Pegangan dipapar sebagai Reserved (tiada butiran) kepada orang lain, termasuk Admin, supaya
-- kalendar dan semakan availability (FR4.6, FR6) sepadan dengan semakan di server.
-- Pegangan milik penonton sendiri tidak dipapar supaya dia boleh claim dan menempah.
-- item_id = id entri waiting_list (unik, tidak bertembung dengan reservation_items.id).
-- ---------------------------------------------------------------------------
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
  requester_department text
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
      case when v.is_admin or r.requester_id = v.id then p.department end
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
      null::text
    from public.waiting_list w
    cross join viewer v
    where v.id is not null
      and w.status in ('notified', 'claimed')
      and w.expires_at > now()
      and w.user_id is distinct from v.id
      and w.desired_start_at < p_to
      and w.desired_end_at > p_from
  ) holdings
  order by 7, 1;
$$;

revoke execute on function public.list_holdings(timestamptz, timestamptz) from public, anon;
grant execute on function public.list_holdings(timestamptz, timestamptz) to authenticated;
