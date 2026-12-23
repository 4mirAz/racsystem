-- PRD v2.25: tiga aktor. Peranan 'admin' dipecahkan kepada 'room_admin' (Admin Bilik, Bahagian
-- Pentadbiran) dan 'it_admin' (Admin IT, Unit IT). Halaman sama; akses ikut bahagian:
--   room_admin: bahagian bilik (lulus / tolak), urus bilik, batal tempahan yang ada bilik
--   it_admin:   bahagian equipment (lulus / tolak), Confirm Return, urus equipment, batal tempahan yang
--               ada equipment, Urus Pengguna
--   kedua-dua:  kalendar penuh, Dashboard dan laporan (digabung), notifikasi bahagian berkaitan
-- Peranan masih ditetapkan terus dalam database. Fungsi di bawah disalin dari migration terdahulu
-- dengan semakan peranan sahaja yang berubah. Selamat dijalankan semula.

-- ---------------------------------------------------------------------------
-- profiles.role
-- ---------------------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'room_admin' where role = 'admin';
alter table public.profiles
  add constraint profiles_role_check check (role in ('staff', 'room_admin', 'it_admin'));

-- ---------------------------------------------------------------------------
-- Semakan peranan. is_admin() = mana-mana Admin aktif (baca semua, kalendar, laporan).
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('room_admin', 'it_admin') and is_active
  );
$$;

create or replace function public.is_room_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'room_admin' and is_active
  );
$$;

create or replace function public.is_it_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'it_admin' and is_active
  );
$$;

-- Admin yang boleh urus tempahan ini: Admin Bilik jika ada bilik, Admin IT jika ada equipment
create or replace function public.rac_can_admin_reservation(p_reservation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reservation_items ri
     where ri.reservation_id = p_reservation_id
       and ((ri.resource_type = 'room' and public.is_room_admin())
            or (ri.resource_type = 'equipment' and public.is_it_admin()))
  );
$$;

-- Penerima notifikasi Admin bagi satu tempahan: Admin aktif bagi bahagian yang ada dalam tempahan
create or replace function public.rac_admin_recipients(p_reservation_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
    from public.profiles p
   where p.is_active
     and (
       (p.role = 'room_admin' and exists (
          select 1 from public.reservation_items ri
           where ri.reservation_id = p_reservation_id and ri.resource_type = 'room'))
       or (p.role = 'it_admin' and exists (
          select 1 from public.reservation_items ri
           where ri.reservation_id = p_reservation_id and ri.resource_type = 'equipment'))
     );
$$;

revoke execute on function public.is_room_admin() from public, anon;
revoke execute on function public.is_it_admin() from public, anon;
revoke execute on function public.rac_can_admin_reservation(uuid) from public, anon;
revoke execute on function public.rac_admin_recipients(uuid) from public, anon, authenticated;
grant execute on function public.is_room_admin() to authenticated;
grant execute on function public.is_it_admin() to authenticated;
grant execute on function public.rac_can_admin_reservation(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: bilik diurus Admin Bilik, equipment diurus Admin IT (baca kekal untuk semua Admin)
-- ---------------------------------------------------------------------------
drop policy if exists rooms_insert_admin on public.rooms;
drop policy if exists rooms_update_admin on public.rooms;
create policy rooms_insert_admin on public.rooms
  for insert to authenticated
  with check (public.is_room_admin());
create policy rooms_update_admin on public.rooms
  for update to authenticated
  using (public.is_room_admin())
  with check (public.is_room_admin());

drop policy if exists equipments_insert_admin on public.equipments;
drop policy if exists equipments_update_admin on public.equipments;
create policy equipments_insert_admin on public.equipments
  for insert to authenticated
  with check (public.is_it_admin());
create policy equipments_update_admin on public.equipments
  for update to authenticated
  using (public.is_it_admin())
  with check (public.is_it_admin());

-- ---------------------------------------------------------------------------
-- Fungsi aliran kerja (disalin, semakan peranan dikemas kini)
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
  v_title text := btrim(coalesce(p_booking ->> 'title', ''));
  v_purpose text := nullif(btrim(coalesce(p_booking ->> 'purpose', '')), '');
  v_refreshment text := nullif(p_booking ->> 'refreshment_provider', '');
  v_room_id uuid := nullif(p_booking ->> 'room_id', '')::uuid;
  v_equipment jsonb := coalesce(p_booking -> 'equipment', '[]'::jsonb);
  v_slots jsonb := coalesce(p_booking -> 'slots', '[]'::jsonb);
  v_slot_count int;
  v_batch_id uuid;
  v_slot jsonb;
  v_line jsonb;
  v_start timestamptz;
  v_end timestamptz;
  v_lock_key text;
  v_reservation_id uuid;
  v_reference text;
  v_result jsonb := '[]'::jsonb;
  v_admin_id uuid;
begin
  -- Hanya Staff boleh menempah. Admin tidak menempah dari kalendar (PRD Section 4).
  select full_name into v_requester_name
    from public.profiles
   where id = v_user_id and role = 'staff';
  if not found then
    raise exception 'RAC_NOT_STAFF';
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

  -- Semak semua slot dahulu (semua atau tiada)
  for v_slot in select * from jsonb_array_elements(v_slots)
  loop
    v_start := (v_slot ->> 'start_at')::timestamptz;
    v_end := (v_slot ->> 'end_at')::timestamptz;
    -- BR2: tidak boleh mula pada masa lepas, tempoh 30 minit hingga 8 jam
    if v_start <= now() then
      raise exception 'RAC_PAST';
    end if;
    if v_end - v_start < interval '30 minutes' or v_end - v_start > interval '8 hours' then
      raise exception 'RAC_DURATION';
    end if;
    -- BR4
    if v_room_id is not null and public.check_room_conflict(v_room_id, v_start, v_end, null) then
      raise exception 'RAC_CONFLICT';
    end if;
    -- BR5
    if exists (
      select 1 from jsonb_array_elements(v_equipment) e
       where public.check_equipment_available((e ->> 'equipment_id')::uuid, v_start, v_end, null)
             < (e ->> 'quantity')::int
    ) then
      raise exception 'RAC_CONFLICT';
    end if;
  end loop;

  v_batch_id := case when v_slot_count > 1 then gen_random_uuid() end;

  for v_slot in select * from jsonb_array_elements(v_slots)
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

    -- Notifikasi dalam sistem sahaja (FR7): peminta dan semua Admin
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

  return v_result;
end;
$$;

create or replace function public.request_cancellation(p_reservation_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_reservation public.reservations%rowtype;
  v_requester_name text;
  v_admin_id uuid;
begin
  if v_reason is null then
    raise exception 'RAC_REASON_REQUIRED';
  end if;
  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if not found or v_reservation.requester_id is distinct from v_user_id then
    raise exception 'RAC_NO_ACCESS';
  end if;
  if v_reservation.status not in ('pending', 'approved') or v_reservation.end_at <= now() then
    raise exception 'RAC_NOT_CANCELLABLE';
  end if;

  update public.reservations
     set cancel_request_reason = v_reason,
         cancel_requested_at = now()
   where id = p_reservation_id;

  insert into public.activity_logs (actor_id, action, reservation_id)
  values (v_user_id, 'cancel_requested', p_reservation_id);

  select full_name into v_requester_name from public.profiles where id = v_user_id;
  for v_admin_id in select public.rac_admin_recipients(p_reservation_id)
  loop
    perform public.rac_notify(
      v_admin_id, 'cancel_request', p_reservation_id, null,
      'Permohonan batal', 'Cancellation request',
      v_reservation.reference_number || ': ' || v_requester_name || ' memohon batal kurang 2 jam sebelum mula.',
      v_reservation.reference_number || ': ' || v_requester_name || ' asked to cancel less than 2 hours before start.'
    );
  end loop;
end;
$$;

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

create or replace function public.admin_cancel(p_reservation_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.reservations%rowtype;
begin
  -- PRD v2.25: tempahan ada bilik -> Admin Bilik, ada equipment -> Admin IT
  if not public.rac_can_admin_reservation(p_reservation_id) then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if not found or v_reservation.status not in ('pending', 'approved') then
    raise exception 'RAC_NOT_CANCELLABLE';
  end if;

  perform public.rac_cancel_reservation(
    p_reservation_id,
    (select auth.uid()),
    coalesce(nullif(btrim(coalesce(p_reason, '')), ''), v_reservation.cancel_request_reason)
  );
end;
$$;

create or replace function public.confirm_return(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_item public.reservation_items%rowtype;
  v_reservation public.reservations%rowtype;
begin
  -- PRD v2.25: pemulangan equipment disahkan oleh Admin IT sahaja
  if not public.is_it_admin() then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  select * into v_item from public.reservation_items where id = p_item_id for update;
  if not found or v_item.return_status <> 'pending' then
    raise exception 'RAC_ALREADY_RETURNED';
  end if;
  select * into v_reservation from public.reservations where id = v_item.reservation_id for update;

  update public.reservation_items
     set return_status = 'returned',
         returned_at = now(),
         returned_confirmed_by = v_admin_id
   where id = p_item_id;

  insert into public.activity_logs (actor_id, action, reservation_id)
  values (v_admin_id, 'return_confirmed', v_item.reservation_id);

  if v_reservation.status = 'approved'
     and v_reservation.end_at <= now()
     and not exists (
       select 1 from public.reservation_items
        where reservation_id = v_reservation.id
          and resource_type = 'equipment'
          and return_status = 'pending'
     ) then
    update public.reservations set status = 'completed' where id = v_reservation.id;
  end if;

  perform public.process_waiting_list(
    'equipment', null, v_item.equipment_id, v_reservation.start_at, v_reservation.end_at
  );
end;
$$;

create or replace function public.set_user_active(p_user_id uuid, p_active boolean, p_reason text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_profile public.profiles%rowtype;
  v_reservation_id uuid;
  v_entry record;
  v_cancelled int := 0;
begin
  -- PRD v2.25: Urus Pengguna untuk Admin IT sahaja
  if not public.is_it_admin() then
    raise exception 'RAC_NOT_ADMIN';
  end if;
  if p_user_id = v_admin_id then
    raise exception 'RAC_SELF';
  end if;

  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found or v_profile.is_active = p_active then
    raise exception 'RAC_INVALID';
  end if;

  if p_active then
    update public.profiles
       set is_active = true, deactivated_at = null, deactivated_by = null, deactivation_reason = null
     where id = p_user_id;

    insert into public.activity_logs (actor_id, action, target_user_id, details)
    values (v_admin_id, 'user_reactivated', p_user_id, null);
    return 0;
  end if;

  if v_reason is null then
    raise exception 'RAC_REASON_REQUIRED';
  end if;
  if char_length(v_reason) > 1000 then
    raise exception 'RAC_INVALID';
  end if;

  update public.profiles
     set is_active = false, deactivated_at = now(), deactivated_by = v_admin_id, deactivation_reason = v_reason
   where id = p_user_id;

  for v_reservation_id in
    select id from public.reservations
     where requester_id = p_user_id
       and status in ('pending', 'approved')
       and start_at > now()
     order by start_at
       for update
  loop
    perform public.rac_cancel_reservation(v_reservation_id, v_admin_id, v_reason);
    v_cancelled := v_cancelled + 1;
  end loop;

  for v_entry in
    select id, status, resource_type, room_id, equipment_id, desired_start_at, desired_end_at
      from public.waiting_list
     where user_id = p_user_id
       and status in ('waiting', 'notified')
     order by created_at
       for update
  loop
    update public.waiting_list set status = 'left' where id = v_entry.id;
    -- Entri yang sudah dimaklumkan memegang giliran: serahkan kepada orang seterusnya (BR10)
    if v_entry.status = 'notified' then
      perform public.process_waiting_list(
        v_entry.resource_type, v_entry.room_id, v_entry.equipment_id,
        v_entry.desired_start_at, v_entry.desired_end_at
      );
    end if;
  end loop;

  insert into public.activity_logs (actor_id, action, target_user_id, details)
  values (v_admin_id, 'user_deactivated', p_user_id,
          jsonb_build_object('reason', v_reason, 'cancelled_count', v_cancelled));
  return v_cancelled;
end;
$$;
