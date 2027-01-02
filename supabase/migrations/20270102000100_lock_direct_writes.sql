-- Keselamatan tulisan (Fasa A, 2 Januari 2027).
-- 1. Semua tulisan ke reservations, approval_sections, reservation_items dan waiting_list
--    hanya melalui fungsi database (security definer). Client tiada hak insert / update / delete
--    dan polisi RLS tulis dibuang, jadi semakan double-booking (BR4, BR5), peranan bahagian
--    (v2.25) dan Confirm Return (FR9.3) tidak boleh dipintas melalui Supabase API.
-- 2. activity_logs: pengguna hanya boleh tulis log booking_conflict miliknya (actions/bookings.ts).
-- 3. Fungsi dalaman tidak boleh dipanggil terus oleh client.
-- 4. create_reservations dan update_reservation tolak masa di luar 08:00 hingga 17:00 (FR6.1, v2.22).
-- service_role kekal dengan hak penuh (skrip dev:accounts). Selamat dijalankan semula.

-- ---------------------------------------------------------------------------
-- 1. Tarik hak tulis client. TRUNCATE tidak ditapis RLS, jadi ditarik untuk semua table.
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate on
  public.reservations,
  public.approval_sections,
  public.reservation_items,
  public.waiting_list,
  public.maintenance_schedules
from authenticated, anon;
revoke update (status, claimed_at) on public.waiting_list from authenticated;

revoke truncate on all tables in schema public from authenticated, anon;
revoke update, delete on public.activity_logs from authenticated, anon;

drop policy if exists reservations_insert_own on public.reservations;
drop policy if exists reservations_update_admin on public.reservations;
drop policy if exists approval_sections_insert_own on public.approval_sections;
drop policy if exists approval_sections_update_admin on public.approval_sections;
drop policy if exists reservation_items_insert_own on public.reservation_items;
drop policy if exists reservation_items_update_admin on public.reservation_items;
drop policy if exists waiting_list_insert_own on public.waiting_list;
drop policy if exists waiting_list_update_own on public.waiting_list;

-- ---------------------------------------------------------------------------
-- 2. activity_logs: hanya booking_conflict milik sendiri, tanpa rujukan lain.
--    Log lain ditulis oleh fungsi database.
-- ---------------------------------------------------------------------------
drop policy if exists activity_logs_insert_own on public.activity_logs;
drop policy if exists activity_logs_insert_conflict_own on public.activity_logs;
create policy activity_logs_insert_conflict_own on public.activity_logs
  for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and action = 'booking_conflict'
    and reservation_id is null
    and section_id is null
    and waiting_list_id is null
    and details is null
  );
grant insert on public.activity_logs to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Fungsi dalaman: dipanggil oleh fungsi security definer sahaja
-- ---------------------------------------------------------------------------
revoke execute on function public.process_waiting_list(text, uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.recalculate_reservation_status(uuid) from public, anon, authenticated;
revoke execute on function public.generate_reference_number(timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Waktu pejabat (FR6.1, PRD v2.22): mula >= 08:00, tamat <= 17:00, hari yang sama,
--    waktu Asia/Kuala_Lumpur. Sama dengan CALENDAR_START_HOUR / CALENDAR_END_HOUR.
-- ---------------------------------------------------------------------------
create or replace function public.rac_within_office_hours(p_start timestamptz, p_end timestamptz)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_start is not null and p_end is not null and p_end > p_start
     and (p_start at time zone 'Asia/Kuala_Lumpur')::date = (p_end at time zone 'Asia/Kuala_Lumpur')::date
     and (p_start at time zone 'Asia/Kuala_Lumpur')::time >= time '08:00'
     and (p_end at time zone 'Asia/Kuala_Lumpur')::time <= time '17:00';
$$;
revoke execute on function public.rac_within_office_hours(timestamptz, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- create_reservations(): salinan 20261228000100_stakeholder_alignment.sql + semakan waktu
-- ---------------------------------------------------------------------------
create or replace function public.create_reservations(p_booking jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_requester_name text;
  v_requester_phone text;
  v_title text := btrim(coalesce(p_booking ->> 'title', ''));
  v_purpose text := nullif(btrim(coalesce(p_booking ->> 'purpose', '')), '');
  v_refreshment text := nullif(p_booking ->> 'refreshment_provider', '');
  v_room_id uuid := nullif(p_booking ->> 'room_id', '')::uuid;
  v_equipment jsonb := coalesce(p_booking -> 'equipment', '[]'::jsonb);
  v_slots jsonb := coalesce(p_booking -> 'slots', '[]'::jsonb);
  v_slot_count int;
  v_open_slots jsonb := '[]'::jsonb;
  v_failed jsonb := '[]'::jsonb;
  v_batch_id uuid;
  v_slot jsonb;
  v_start timestamptz;
  v_end timestamptz;
  v_lock_key text;
  v_reservation_id uuid;
  v_reference text;
  v_result jsonb := '[]'::jsonb;
  v_admin_id uuid;
begin
  -- Hanya Staff boleh menempah. Admin tidak menempah dari kalendar (PRD Section 4).
  select full_name, nullif(btrim(coalesce(phone, '')), '')
    into v_requester_name, v_requester_phone
    from public.profiles
   where id = v_user_id and role = 'staff';
  if not found then
    raise exception 'RAC_NOT_STAFF';
  end if;
  -- FR2.1 (v2.27): Admin perlu nombor telefon untuk hubungi peminta
  if v_requester_phone is null then
    raise exception 'RAC_PHONE_REQUIRED';
  end if;

  v_slot_count := jsonb_array_length(v_slots);
  if v_title = '' or char_length(v_title) > 150
     or v_slot_count < 1 or v_slot_count > 10
     or jsonb_typeof(v_equipment) <> 'array'
     or (v_room_id is null and jsonb_array_length(v_equipment) = 0) then
    raise exception 'RAC_INVALID';
  end if;
  -- FR3.9: makan / minum hanya untuk tempahan yang ada bilik
  if v_refreshment is not null and v_room_id is null then
    raise exception 'RAC_INVALID';
  end if;
  -- Satu jenis peralatan sekali sahaja, kuantiti sekurang-kurangnya 1
  if (select count(*) <> count(distinct e ->> 'equipment_id')
            or bool_or(coalesce((e ->> 'quantity')::int, 0) < 1)
        from jsonb_array_elements(v_equipment) e) then
    raise exception 'RAC_INVALID';
  end if;

  -- BR6: resource bukan active tidak boleh ditempah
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

  -- Kunci resource ikut susunan tetap (bilik dahulu, kemudian id peralatan menaik)
  for v_lock_key in
    select key from (
      select 'room:' || v_room_id::text as key where v_room_id is not null
      union all
      select 'equipment:' || (e ->> 'equipment_id') from jsonb_array_elements(v_equipment) e
    ) keys
    order by key
  loop
    perform pg_advisory_xact_lock(hashtext('rac_resource'), hashtext(v_lock_key));
  end loop;

  -- Semak setiap slot. Peraturan masa (BR2) menolak semua; pertindihan (BR4, BR5) hanya melangkau tarikh itu.
  for v_slot in select * from jsonb_array_elements(v_slots)
  loop
    v_start := (v_slot ->> 'start_at')::timestamptz;
    v_end := (v_slot ->> 'end_at')::timestamptz;
    if v_start <= now() then
      raise exception 'RAC_PAST';
    end if;
    if v_end - v_start < interval '30 minutes' or v_end - v_start > interval '8 hours' then
      raise exception 'RAC_DURATION';
    end if;
    -- FR6.1 (PRD v2.22): waktu pejabat 08:00 hingga 17:00 waktu Malaysia, hari yang sama
    if not public.rac_within_office_hours(v_start, v_end) then
      raise exception 'RAC_OUTSIDE_HOURS';
    end if;
    if (v_room_id is not null and public.check_room_conflict(v_room_id, v_start, v_end, null))
       or exists (
         select 1 from jsonb_array_elements(v_equipment) e
          where public.check_equipment_available((e ->> 'equipment_id')::uuid, v_start, v_end, null)
                < (e ->> 'quantity')::int
       ) then
      v_failed := v_failed || jsonb_build_array(v_slot ->> 'start_at');
    else
      v_open_slots := v_open_slots || jsonb_build_array(v_slot);
    end if;
  end loop;

  -- Semua tarikh bertindih: tiada tempahan dicipta (aplikasi rekod satu booking_conflict)
  if jsonb_array_length(v_open_slots) = 0 then
    raise exception 'RAC_CONFLICT';
  end if;

  -- Booking Conflict Rate (FR10.2): satu log bagi setiap tarikh yang dilangkau
  insert into public.activity_logs (actor_id, action, details)
  select v_user_id, 'booking_conflict', jsonb_build_object('start_at', value)
    from jsonb_array_elements_text(v_failed);

  v_batch_id := case when jsonb_array_length(v_open_slots) > 1 then gen_random_uuid() end;

  for v_slot in select * from jsonb_array_elements(v_open_slots)
  loop
    insert into public.reservations (
      requester_id, title, purpose, refreshment_provider, start_at, end_at, batch_id
    )
    values (
      v_user_id, v_title, v_purpose, v_refreshment,
      (v_slot ->> 'start_at')::timestamptz, (v_slot ->> 'end_at')::timestamptz, v_batch_id
    )
    returning id, reference_number into v_reservation_id, v_reference;

    -- Tempahan campur ada dua bahagian kelulusan (BR7)
    if v_room_id is not null then
      insert into public.approval_sections (reservation_id, section_type) values (v_reservation_id, 'room');
      insert into public.reservation_items (reservation_id, resource_type, room_id)
      values (v_reservation_id, 'room', v_room_id);
    end if;
    if jsonb_array_length(v_equipment) > 0 then
      insert into public.approval_sections (reservation_id, section_type) values (v_reservation_id, 'equipment');
      insert into public.reservation_items (reservation_id, resource_type, equipment_id, quantity)
      select v_reservation_id, 'equipment', (e ->> 'equipment_id')::uuid, (e ->> 'quantity')::int
        from jsonb_array_elements(v_equipment) e;
    end if;

    insert into public.activity_logs (actor_id, action, reservation_id, details)
    values (v_user_id, 'booking_created', v_reservation_id,
            case when v_batch_id is not null then jsonb_build_object('batch_id', v_batch_id) end);

    -- Notifikasi (FR7): peminta dan Admin bahagian berkenaan
    insert into public.notifications (recipient_id, type, reservation_id, title_ms, title_en, message_ms, message_en)
    values (v_user_id, 'booking_submitted', v_reservation_id,
            'Tempahan dihantar', 'Booking submitted',
            v_reference || ' sedang menunggu kelulusan.', v_reference || ' is waiting for approval.');
    for v_admin_id in select public.rac_admin_recipients(v_reservation_id)
    loop
      insert into public.notifications (recipient_id, type, reservation_id, title_ms, title_en, message_ms, message_en)
      values (v_admin_id, 'booking_submitted', v_reservation_id,
              'Tempahan baharu', 'New booking',
              v_reference || ' daripada ' || v_requester_name || ' menunggu kelulusan.',
              v_reference || ' from ' || v_requester_name || ' is waiting for approval.');
    end loop;

    v_result := v_result || jsonb_build_array(
      jsonb_build_object('id', v_reservation_id, 'reference_number', v_reference)
    );
  end loop;

  return jsonb_build_object('created', v_result, 'failed', v_failed);
end;
$$;

-- ---------------------------------------------------------------------------
-- update_reservation(): salinan 20261223000300_split_admin_roles.sql + semakan waktu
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
  -- FR6.1 (PRD v2.22): waktu pejabat 08:00 hingga 17:00 waktu Malaysia, hari yang sama
  if not public.rac_within_office_hours(v_start, v_end) then
    raise exception 'RAC_OUTSIDE_HOURS';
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

  -- FR7 (v2.24): jenis ke-7, kepada Admin bahagian berkaitan (v2.25)
  for v_admin_id in select public.rac_admin_recipients(p_reservation_id)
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

revoke execute on function public.create_reservations(jsonb) from public, anon;
revoke execute on function public.update_reservation(uuid, jsonb) from public, anon;
grant execute on function public.create_reservations(jsonb) to authenticated;
grant execute on function public.update_reservation(uuid, jsonb) to authenticated;

-- service_role: skrip dev:accounts (server sahaja)
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
