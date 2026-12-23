-- PRD v2.24 (FR3.10): Staff boleh ubah tempahan sendiri sebelum Admin membuat keputusan.
-- Syarat: tempahan pending, semua bahagian kelulusan pending, belum bermula, tiada permohonan batal.
-- Semua butiran boleh diubah (tajuk, tujuan, makan/minum, tarikh, masa, bilik, equipment).
-- Semakan sama seperti create_reservations; tempahan itu sendiri dikecualikan dari semakan pertindihan.
-- Notifikasi jenis ke-7 booking_updated kepada semua Admin. Selamat dijalankan semula.

-- ---------------------------------------------------------------------------
-- notifications: jenis booking_updated
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (
    type in (
      'booking_submitted',
      'booking_approved',
      'booking_rejected',
      'booking_cancelled',
      'cancel_request',
      'waiting_list_available',
      'booking_updated'
    )
  );

-- ---------------------------------------------------------------------------
-- update_reservation(): ubah satu tempahan pending milik pemanggil
-- p_booking: { title, purpose, refreshment_provider, room_id, equipment: [{equipment_id, quantity}],
--              start_at, end_at }
-- Kod ralat: RAC_NOT_STAFF, RAC_NOT_FOUND, RAC_NOT_EDITABLE, RAC_INVALID, RAC_NOT_ACTIVE, RAC_PAST,
--            RAC_DURATION, RAC_CONFLICT
-- ---------------------------------------------------------------------------
create or replace function public.update_reservation(p_reservation_id uuid, p_booking jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_requester_name text;
  v_reservation public.reservations%rowtype;
  v_title text := btrim(coalesce(p_booking ->> 'title', ''));
  v_purpose text := nullif(btrim(coalesce(p_booking ->> 'purpose', '')), '');
  v_refreshment text := nullif(p_booking ->> 'refreshment_provider', '');
  v_room_id uuid := nullif(p_booking ->> 'room_id', '')::uuid;
  v_equipment jsonb := coalesce(p_booking -> 'equipment', '[]'::jsonb);
  v_start timestamptz := (p_booking ->> 'start_at')::timestamptz;
  v_end timestamptz := (p_booking ->> 'end_at')::timestamptz;
  v_old_items jsonb;
  v_old_start timestamptz;
  v_old_end timestamptz;
  v_lock_key text;
  v_item record;
  v_admin_id uuid;
begin
  -- Hanya Staff (PRD Section 4). Akaun tidak aktif disekat oleh trigger rac_block_inactive_user.
  select full_name into v_requester_name
    from public.profiles
   where id = v_user_id and role = 'staff' and is_active;
  if not found then
    raise exception 'RAC_NOT_STAFF';
  end if;

  -- Kunci baris tempahan supaya Admin tidak membuat keputusan serentak dengan edit
  select * into v_reservation
    from public.reservations
   where id = p_reservation_id and requester_id = v_user_id
   for update;
  if not found then
    raise exception 'RAC_NOT_FOUND';
  end if;

  if v_reservation.status <> 'pending'
     or v_reservation.start_at <= now()
     or v_reservation.cancel_requested_at is not null
     or exists (
       select 1 from public.approval_sections s
        where s.reservation_id = p_reservation_id and s.status <> 'pending'
     ) then
    raise exception 'RAC_NOT_EDITABLE';
  end if;

  -- Input (sama seperti create_reservations)
  if v_title = '' or char_length(v_title) > 150
     or v_start is null or v_end is null
     or jsonb_typeof(v_equipment) <> 'array'
     or (v_room_id is null and jsonb_array_length(v_equipment) = 0) then
    raise exception 'RAC_INVALID';
  end if;
  if v_refreshment is not null and v_room_id is null then
    raise exception 'RAC_INVALID';
  end if;
  if (select count(*) <> count(distinct e ->> 'equipment_id')
            or bool_or(coalesce((e ->> 'quantity')::int, 0) < 1)
        from jsonb_array_elements(v_equipment) e) then
    raise exception 'RAC_INVALID';
  end if;

  -- BR6
  if v_room_id is not null
     and not exists (select 1 from public.rooms where id = v_room_id and status = 'active') then
    raise exception 'RAC_NOT_ACTIVE';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_equipment) e
     where not exists (
       select 1 from public.equipments q
        where q.id = (e ->> 'equipment_id')::uuid and q.status = 'active'
     )
  ) then
    raise exception 'RAC_NOT_ACTIVE';
  end if;

  -- BR2
  if v_start <= now() then
    raise exception 'RAC_PAST';
  end if;
  if v_end - v_start < interval '30 minutes' or v_end - v_start > interval '8 hours' then
    raise exception 'RAC_DURATION';
  end if;

  -- Kunci resource lama dan baharu ikut susunan tetap (sama seperti create_reservations)
  for v_lock_key in
    select distinct key from (
      select 'room:' || v_room_id::text as key where v_room_id is not null
      union all
      select 'equipment:' || (e ->> 'equipment_id') from jsonb_array_elements(v_equipment) e
      union all
      select case when ri.resource_type = 'room' then 'room:' || ri.room_id::text
                  else 'equipment:' || ri.equipment_id::text end
        from public.reservation_items ri
       where ri.reservation_id = p_reservation_id
    ) keys
    order by key
  loop
    perform pg_advisory_xact_lock(hashtext('rac_resource'), hashtext(v_lock_key));
  end loop;

  -- BR4 / BR5: kecualikan tempahan ini sendiri
  if v_room_id is not null and public.check_room_conflict(v_room_id, v_start, v_end, p_reservation_id) then
    raise exception 'RAC_CONFLICT';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_equipment) e
     where public.check_equipment_available((e ->> 'equipment_id')::uuid, v_start, v_end, p_reservation_id)
           < (e ->> 'quantity')::int
  ) then
    raise exception 'RAC_CONFLICT';
  end if;

  -- Simpan sumber dan masa lama untuk waiting list dan log
  v_old_start := v_reservation.start_at;
  v_old_end := v_reservation.end_at;
  select coalesce(jsonb_agg(jsonb_build_object(
           'resource_type', ri.resource_type, 'room_id', ri.room_id,
           'equipment_id', ri.equipment_id, 'quantity', ri.quantity)), '[]'::jsonb)
    into v_old_items
    from public.reservation_items ri
   where ri.reservation_id = p_reservation_id;

  update public.reservations
     set title = v_title,
         purpose = v_purpose,
         refreshment_provider = v_refreshment,
         start_at = v_start,
         end_at = v_end
   where id = p_reservation_id;

  -- Semua bahagian masih pending (disemak di atas), jadi item dan bahagian dicipta semula ikut sumber baharu
  delete from public.reservation_items where reservation_id = p_reservation_id;
  delete from public.approval_sections where reservation_id = p_reservation_id;

  if v_room_id is not null then
    insert into public.approval_sections (reservation_id, section_type) values (p_reservation_id, 'room');
    insert into public.reservation_items (reservation_id, resource_type, room_id)
    values (p_reservation_id, 'room', v_room_id);
  end if;
  if jsonb_array_length(v_equipment) > 0 then
    insert into public.approval_sections (reservation_id, section_type) values (p_reservation_id, 'equipment');
    insert into public.reservation_items (reservation_id, resource_type, equipment_id, quantity)
    select p_reservation_id, 'equipment', (e ->> 'equipment_id')::uuid, (e ->> 'quantity')::int
      from jsonb_array_elements(v_equipment) e;
  end if;

  insert into public.activity_logs (actor_id, action, reservation_id, details)
  values (v_user_id, 'booking_updated', p_reservation_id, jsonb_build_object(
    'before', jsonb_build_object('start_at', v_old_start, 'end_at', v_old_end, 'items', v_old_items)
  ));

  -- FR7 (v2.24): jenis ke-7, kepada semua Admin aktif
  for v_admin_id in select id from public.profiles where role = 'admin' and is_active
  loop
    perform public.rac_notify(
      v_admin_id, 'booking_updated', p_reservation_id, null,
      'Tempahan dikemas kini', 'Booking updated',
      v_reservation.reference_number || ' dikemas kini oleh ' || v_requester_name || '. Semak butiran terkini sebelum membuat keputusan.',
      v_reservation.reference_number || ' was updated by ' || v_requester_name || '. Check the latest details before deciding.'
    );
  end loop;

  -- Slot lama yang dilepaskan ditawarkan kepada waiting list (FR5)
  for v_item in
    select (i ->> 'resource_type') as resource_type,
           nullif(i ->> 'room_id', '')::uuid as room_id,
           nullif(i ->> 'equipment_id', '')::uuid as equipment_id
      from jsonb_array_elements(v_old_items) i
     order by 1, coalesce(nullif(i ->> 'room_id', ''), i ->> 'equipment_id')
  loop
    perform public.process_waiting_list(
      v_item.resource_type, v_item.room_id, v_item.equipment_id, v_old_start, v_old_end
    );
  end loop;

  return v_reservation.reference_number;
end;
$$;

revoke execute on function public.update_reservation(uuid, jsonb) from public, anon;
grant execute on function public.update_reservation(uuid, jsonb) to authenticated;
