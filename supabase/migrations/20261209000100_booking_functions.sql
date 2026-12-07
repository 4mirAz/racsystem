-- Fasa 2: fungsi untuk kalendar, availability dan cipta tempahan (DATABASE.md Section 11).

-- ---------------------------------------------------------------------------
-- list_holdings(): item yang sedang memegang slot dalam tetingkap [p_from, p_to).
-- Satu sumber untuk kalendar (FR6), availability (FR4.6) dan katalog "sekarang" (FR4.5).
-- Pegang slot = tempahan pending / approved DAN bahagian resource itu tidak ditolak (BR4, BR5, BR7).
-- Peralatan lewat dipulangkan dikira dipinjam tanpa had masa (BR5, PRD v2.5).
-- security definer: Staff perlu tahu slot sibuk, tetapi butiran tempahan orang lain (id, rujukan,
-- tajuk, nama) dipulangkan null. Staff hanya nampak Reserved (FR6.4). Admin nampak semua.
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
  order by r.start_at, ri.id;
$$;

-- ---------------------------------------------------------------------------
-- create_reservations(): cipta satu tempahan bagi setiap slot dalam satu transaction (FR3, FR3.8).
--   Semua atau tiada: satu slot gagal, tiada tempahan dicipta.
--   Kunci advisory bagi setiap bilik dan peralatan, ikut susunan tetap supaya tiada deadlock.
--   Dua tempahan serentak untuk resource sama diproses satu demi satu, jadi yang kedua nampak
--   tempahan pertama dan ditolak (BR4, BR5).
-- Input p_booking (jsonb):
--   { title, purpose, refreshment_provider, room_id, equipment: [{equipment_id, quantity}],
--     slots: [{start_at, end_at}] }
-- Ralat (message): RAC_NOT_STAFF, RAC_INVALID, RAC_PAST, RAC_DURATION, RAC_NOT_ACTIVE, RAC_CONFLICT.
-- Pulangkan [{id, reference_number}] ikut susunan slot.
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
    for v_admin_id in select id from public.profiles where role = 'admin'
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

revoke execute on function public.list_holdings(timestamptz, timestamptz) from public, anon;
revoke execute on function public.create_reservations(jsonb) from public, anon;
grant execute on function public.list_holdings(timestamptz, timestamptz) to authenticated;
grant execute on function public.create_reservations(jsonb) to authenticated;
