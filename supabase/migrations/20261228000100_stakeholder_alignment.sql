-- PRD v2.27: penjajaran dengan jawapan stakeholder (temu bual PQ1 hingga PQ30).
-- 1. Jawatan dalam profil (PQ14) dan telefon wajib sebelum menempah (PQ11, FR2.1).
-- 2. Beberapa tarikh: tarikh bertindih dilangkau, tarikh lain tetap ditempah (PQ17, FR3.8).
-- 3. Batal terus jika lebih 24 jam sebelum mula, kurang 24 jam mohon dan Admin sahkan (PQ19, BR9).

-- ---------------------------------------------------------------------------
-- 1. profiles.position
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists position text;
alter table public.profiles drop constraint if exists profiles_position_length;
alter table public.profiles
  add constraint profiles_position_length check (position is null or char_length(position) <= 100);

-- Pengguna kemas kini profil sendiri (hak lajur). Emel, peranan dan status kekal tidak boleh diubah.
grant update (full_name, department, position, phone, language, theme) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 2. create_reservations(): telefon wajib, tarikh bertindih dilangkau
-- Pulangan: { "created": [{id, reference_number}], "failed": ["<start_at>", ...] }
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
-- 3. BR9 (v2.27): had batal terus 24 jam
-- ---------------------------------------------------------------------------
create or replace function public.cancel_booking(p_reservation_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_reservation public.reservations%rowtype;
begin
  select * into v_reservation from public.reservations where id = p_reservation_id for update;
  if not found or v_reservation.requester_id is distinct from v_user_id then
    raise exception 'RAC_NO_ACCESS';
  end if;
  if v_reservation.status not in ('pending', 'approved') or v_reservation.end_at <= now() then
    raise exception 'RAC_NOT_CANCELLABLE';
  end if;
  if v_reservation.start_at - now() <= interval '24 hours' then
    raise exception 'RAC_MUST_REQUEST';
  end if;

  perform public.rac_cancel_reservation(p_reservation_id, v_user_id, p_reason);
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
      v_reservation.reference_number || ': ' || v_requester_name || ' memohon batal kurang 24 jam sebelum mula.',
      v_reservation.reference_number || ': ' || v_requester_name || ' asked to cancel less than 24 hours before start.'
    );
  end loop;
end;
$$;
