-- Fasa 3 dan 4: kelulusan, batal, Confirm Return, waiting list dan penyelenggaraan malas (DATABASE.md Section 11).
-- Semua fungsi security definer dengan search_path kosong. Setiap satu semak peranan sendiri,
-- tulis activity log dan cipta notifikasi dalam sistem (FR7) dalam satu transaction.
-- Kod ralat (message): RAC_NOT_ADMIN, RAC_NOT_STAFF, RAC_NO_ACCESS, RAC_INVALID, RAC_REASON_REQUIRED,
-- RAC_ALREADY_DECIDED, RAC_NOT_CANCELLABLE, RAC_MUST_REQUEST, RAC_ALREADY_RETURNED,
-- RAC_NOT_CLAIMABLE, RAC_NOT_IN_QUEUE, RAC_PAST.

-- ---------------------------------------------------------------------------
-- Pembantu dalaman (tiada hak laksana untuk authenticated)
-- ---------------------------------------------------------------------------
create or replace function public.rac_notify(
  p_recipient_id uuid,
  p_type text,
  p_reservation_id uuid,
  p_waiting_list_id uuid,
  p_title_ms text,
  p_title_en text,
  p_message_ms text,
  p_message_en text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (
    recipient_id, type, reservation_id, waiting_list_id, title_ms, title_en, message_ms, message_en
  )
  values (
    p_recipient_id, p_type, p_reservation_id, p_waiting_list_id, p_title_ms, p_title_en, p_message_ms, p_message_en
  );
$$;

-- Slot tempahan dibebaskan: maklumkan waiting list setiap resource (BR10).
-- p_only_type null = semua item, 'room' / 'equipment' = bahagian yang ditolak sahaja.
create or replace function public.rac_release_reservation(p_reservation_id uuid, p_only_type text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
begin
  for v_item in
    select ri.resource_type, ri.room_id, ri.equipment_id, r.start_at, r.end_at
      from public.reservation_items ri
      join public.reservations r on r.id = ri.reservation_id
     where ri.reservation_id = p_reservation_id
       and (p_only_type is null or ri.resource_type = p_only_type)
     order by ri.resource_type, coalesce(ri.room_id, ri.equipment_id)
  loop
    perform public.process_waiting_list(
      v_item.resource_type, v_item.room_id, v_item.equipment_id, v_item.start_at, v_item.end_at
    );
  end loop;
end;
$$;

-- Batal tempahan: status, masa, log, notifikasi peminta, kemudian bebaskan slot (BR9).
create or replace function public.rac_cancel_reservation(p_reservation_id uuid, p_actor_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reference text;
  v_requester_id uuid;
begin
  update public.reservations
     set status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = p_actor_id,
         cancel_reason = nullif(btrim(coalesce(p_reason, '')), '')
   where id = p_reservation_id
  returning reference_number, requester_id into v_reference, v_requester_id;

  insert into public.activity_logs (actor_id, action, reservation_id)
  values (p_actor_id, 'booking_cancelled', p_reservation_id);

  perform public.rac_notify(
    v_requester_id, 'booking_cancelled', p_reservation_id, null,
    'Tempahan dibatalkan', 'Booking cancelled',
    v_reference || ' telah dibatalkan.', v_reference || ' has been cancelled.'
  );

  perform public.rac_release_reservation(p_reservation_id, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- decide_section(): Admin lulus atau tolak satu bahagian (FR9.1, BR7, BR8).
-- Tolak tanpa sebab ditolak di sini walaupun UI sudah menyemak.
-- Bahagian yang ditolak membebaskan slotnya kepada waiting list.
-- Pulangkan status keseluruhan tempahan selepas dikira semula.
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

-- ---------------------------------------------------------------------------
-- cancel_booking(): Staff batal terus jika lebih 2 jam sebelum mula (BR9).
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
  if v_reservation.start_at - now() <= interval '2 hours' then
    raise exception 'RAC_MUST_REQUEST';
  end if;

  perform public.rac_cancel_reservation(p_reservation_id, v_user_id, p_reason);
end;
$$;

-- ---------------------------------------------------------------------------
-- request_cancellation(): kurang 2 jam, Staff mohon dengan sebab wajib. Admin sahkan (BR9, FR9.2).
-- ---------------------------------------------------------------------------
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
  for v_admin_id in select id from public.profiles where role = 'admin'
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

-- ---------------------------------------------------------------------------
-- admin_cancel(): Admin sahkan permohonan batal, atau batal mana-mana tempahan aktif (FR9.2).
-- ---------------------------------------------------------------------------
create or replace function public.admin_cancel(p_reservation_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.reservations%rowtype;
begin
  if not public.is_admin() then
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

-- ---------------------------------------------------------------------------
-- confirm_return(): hanya Admin (FR9.3). Semua peralatan pulang dan masa tamat lepas -> completed.
-- Unit yang dipulangkan boleh dipakai semula oleh waiting list.
-- ---------------------------------------------------------------------------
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
  if not public.is_admin() then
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

-- ---------------------------------------------------------------------------
-- join_waiting_list(): Staff sertai giliran, satu entri bagi setiap resource (FR5.1).
-- p_resources: [{type: 'room' | 'equipment', id}]. Entri aktif yang sama tidak digandakan.
-- Pulangkan bilangan entri baharu.
-- ---------------------------------------------------------------------------
create or replace function public.join_waiting_list(p_start timestamptz, p_end timestamptz, p_resources jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_resource jsonb;
  v_type text;
  v_id uuid;
  v_count int := 0;
begin
  if not exists (select 1 from public.profiles where id = v_user_id and role = 'staff') then
    raise exception 'RAC_NOT_STAFF';
  end if;
  if p_start is null or p_end is null or p_end <= p_start
     or jsonb_typeof(p_resources) <> 'array' or jsonb_array_length(p_resources) < 1 then
    raise exception 'RAC_INVALID';
  end if;
  if p_start <= now() then
    raise exception 'RAC_PAST';
  end if;

  for v_resource in select * from jsonb_array_elements(p_resources)
  loop
    v_type := v_resource ->> 'type';
    v_id := (v_resource ->> 'id')::uuid;
    if v_type not in ('room', 'equipment') or v_id is null then
      raise exception 'RAC_INVALID';
    end if;
    if exists (
      select 1 from public.waiting_list
       where user_id = v_user_id
         and status in ('waiting', 'notified')
         and coalesce(room_id, equipment_id) = v_id
         and desired_start_at = p_start
         and desired_end_at = p_end
    ) then
      continue;
    end if;
    insert into public.waiting_list (user_id, resource_type, room_id, equipment_id, desired_start_at, desired_end_at)
    values (
      v_user_id, v_type,
      case when v_type = 'room' then v_id end,
      case when v_type = 'equipment' then v_id end,
      p_start, p_end
    );
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- waiting_list_action(): claim atau leave entri sendiri (FR5.4, FR5.5).
-- Claim hanya bila notified dan belum tamat 2 jam. Orang notified keluar: giliran berpindah.
-- ---------------------------------------------------------------------------
create or replace function public.waiting_list_action(p_entry_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.waiting_list%rowtype;
begin
  select * into v_entry from public.waiting_list where id = p_entry_id for update;
  if not found or v_entry.user_id is distinct from (select auth.uid()) then
    raise exception 'RAC_NO_ACCESS';
  end if;

  if p_action = 'claim' then
    if v_entry.status <> 'notified' or v_entry.expires_at <= now() then
      raise exception 'RAC_NOT_CLAIMABLE';
    end if;
    update public.waiting_list set status = 'claimed', claimed_at = now() where id = p_entry_id;
  elsif p_action = 'leave' then
    if v_entry.status not in ('waiting', 'notified') then
      raise exception 'RAC_NOT_IN_QUEUE';
    end if;
    update public.waiting_list set status = 'left' where id = p_entry_id;
    if v_entry.status = 'notified' then
      perform public.process_waiting_list(
        v_entry.resource_type, v_entry.room_id, v_entry.equipment_id,
        v_entry.desired_start_at, v_entry.desired_end_at
      );
    end if;
  else
    raise exception 'RAC_INVALID';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- my_waiting_list_positions(): kedudukan FIFO entri sendiri (BR10).
-- RLS hanya tunjuk entri sendiri, jadi kiraan giliran dibuat di sini tanpa dedahkan orang lain.
-- ---------------------------------------------------------------------------
create or replace function public.my_waiting_list_positions()
returns table (entry_id uuid, queue_position int)
language sql
stable
security definer
set search_path = ''
as $$
  select ranked.id, ranked.position::int
    from (
      select w.id, w.user_id,
             row_number() over (
               partition by w.resource_type, coalesce(w.room_id, w.equipment_id), w.desired_start_at, w.desired_end_at
               order by w.created_at, w.id
             ) as position
        from public.waiting_list w
       where w.status in ('waiting', 'notified')
    ) ranked
   where ranked.user_id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- run_maintenance(): proses malas, tiada cron berat (ARCHITECTURE Section 10).
--   1. Entri notified lepas 2 jam jadi expired, orang seterusnya dimaklumkan (BR10).
--   2. Tempahan approved yang sudah tamat tanpa peralatan belum pulang jadi completed (FR9.3, FR9.4).
-- Selamat dipanggil oleh sesiapa yang login: hasilnya sama tanpa mengira pemanggil.
-- ---------------------------------------------------------------------------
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
-- Hak laksana
-- ---------------------------------------------------------------------------
revoke execute on function public.rac_notify(uuid, text, uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.rac_release_reservation(uuid, text) from public, anon, authenticated;
revoke execute on function public.rac_cancel_reservation(uuid, uuid, text) from public, anon, authenticated;

revoke execute on function public.decide_section(uuid, text, text) from public, anon;
revoke execute on function public.cancel_booking(uuid, text) from public, anon;
revoke execute on function public.request_cancellation(uuid, text) from public, anon;
revoke execute on function public.admin_cancel(uuid, text) from public, anon;
revoke execute on function public.confirm_return(uuid) from public, anon;
revoke execute on function public.join_waiting_list(timestamptz, timestamptz, jsonb) from public, anon;
revoke execute on function public.waiting_list_action(uuid, text) from public, anon;
revoke execute on function public.my_waiting_list_positions() from public, anon;
revoke execute on function public.run_maintenance() from public, anon;

grant execute on function public.decide_section(uuid, text, text) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.request_cancellation(uuid, text) to authenticated;
grant execute on function public.admin_cancel(uuid, text) to authenticated;
grant execute on function public.confirm_return(uuid) to authenticated;
grant execute on function public.join_waiting_list(timestamptz, timestamptz, jsonb) to authenticated;
grant execute on function public.waiting_list_action(uuid, text) to authenticated;
grant execute on function public.my_waiting_list_positions() to authenticated;
grant execute on function public.run_maintenance() to authenticated;
