-- Fasa 1: fungsi dan trigger ikut DATABASE.md Section 11.
-- Semua fungsi guna search_path kosong dan nama penuh skema supaya selamat.

-- ---------------------------------------------------------------------------
-- is_admin(): peranan dibaca dari profiles, bukan dari JWT (DATABASE.md Section 13).
-- security definer supaya polisi RLS pada profiles tidak berulang ke diri sendiri.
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
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- handle_new_user(): cipta profil Staff pada login SSO pertama (BR1, FR1.4).
-- Emel bukan @rac.gov.my: tiada profil. Aplikasi tamatkan sesi (app/auth/callback).
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(new.email, '')));
  v_name text;
begin
  if v_email !~ '^[^@\s]+@rac\.gov\.my$' then
    return new;
  end if;

  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(v_email, '@', 1)
  );
  -- profiles.full_name minimum 2 aksara
  if char_length(v_name) < 2 then
    v_name := v_email;
  end if;

  insert into public.profiles (id, email, full_name, role, language, theme)
  values (new.id, v_email, v_name, 'staff', 'ms', 'light')
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- hook_restrict_rac_domain(): Supabase Auth Hook "Before User Created".
-- Lapisan tambahan BR1: tolak akaun bukan @rac.gov.my sebelum auth.users dicipta.
-- Perlu diaktifkan dalam Dashboard > Authentication > Hooks (supabase/SETUP.md).
-- Semakan di app/auth/callback kekal walaupun hook tidak diaktifkan.
-- ---------------------------------------------------------------------------
create or replace function public.hook_restrict_rac_domain(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(event -> 'user' ->> 'email', '')));
begin
  if v_email ~ '^[^@\s]+@rac\.gov\.my$' then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error',
    jsonb_build_object(
      'http_code', 403,
      'message', 'Only @rac.gov.my accounts may sign in.'
    )
  );
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_restrict_rac_domain(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_rac_domain(jsonb) from authenticated, anon, public;

-- ---------------------------------------------------------------------------
-- generate_reference_number(): RAC-YYYY-XXXX, urutan bermula 0001 setiap tahun.
-- Kunci advisory ikut tahun supaya panggilan serentak tidak dapat nombor sama.
-- Kunci dilepaskan bila transaction tamat, jadi insert mesti dalam transaction sama.
-- security definer: kiraan perlu nampak semua tempahan, bukan yang dibenarkan RLS sahaja.
-- ---------------------------------------------------------------------------
create or replace function public.generate_reference_number(p_created_at timestamptz default now())
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Tahun ikut waktu Malaysia supaya 1 Januari 00:00 MYT mula urutan baharu
  v_year int := extract(year from p_created_at at time zone 'Asia/Kuala_Lumpur')::int;
  v_prefix text := 'RAC-' || v_year::text || '-';
  v_next int;
begin
  perform pg_advisory_xact_lock(hashtext('rac_reference_number'), v_year);

  select coalesce(max(substring(reference_number from char_length(v_prefix) + 1)::int), 0) + 1
    into v_next
    from public.reservations
   where reference_number like v_prefix || '%';

  return v_prefix || case
    when v_next < 10000 then lpad(v_next::text, 4, '0')
    else v_next::text
  end;
end;
$$;

-- Isi reference_number secara automatik jika tidak dihantar
create or replace function public.set_reference_number()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.reference_number is null then
    new.reference_number := public.generate_reference_number(coalesce(new.created_at, now()));
  end if;
  return new;
end;
$$;

create trigger reservations_set_reference_number
  before insert on public.reservations
  for each row execute function public.set_reference_number();

-- ---------------------------------------------------------------------------
-- check_room_conflict(): true jika bilik sudah ditempah dalam [mula, tamat) (BR4).
-- Tempahan aktif = pending atau approved, bahagian bilik bukan rejected.
-- security definer: Staff perlu tahu slot sibuk walaupun tidak boleh baca tempahan orang lain.
-- Pulangkan boolean sahaja, tiada butiran tempahan didedahkan.
-- ---------------------------------------------------------------------------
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
  );
$$;

-- ---------------------------------------------------------------------------
-- check_equipment_available(): baki unit dalam [mula, tamat) (BR5).
-- Item pending pulangan yang sudah lepas masa tamat dikira masih dipinjam
-- tanpa had masa sehingga Admin Confirm Return (PRD v2.5).
-- ---------------------------------------------------------------------------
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
      ), 0),
    0
  )::int;
$$;

-- ---------------------------------------------------------------------------
-- recalculate_reservation_status(): status keseluruhan ikut BR7 (PRD v2.1).
--   ada bahagian pending -> pending
--   semua diputuskan, sekurang-kurangnya satu approved -> approved
--   semua rejected -> rejected
-- Tidak ubah tempahan cancelled atau completed.
-- Item equipment jadi return pending bila bahagian equipment diluluskan (Section 7).
-- security invoker: hanya Admin boleh kemas kini tempahan melalui RLS.
-- ---------------------------------------------------------------------------
create or replace function public.recalculate_reservation_status(p_reservation_id uuid)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_current text;
  v_total int;
  v_pending int;
  v_approved int;
  v_next text;
begin
  select status into v_current
    from public.reservations
   where id = p_reservation_id
     for update;

  if not found then
    return null;
  end if;
  if v_current in ('cancelled', 'completed') then
    return v_current;
  end if;

  select count(*),
         count(*) filter (where status = 'pending'),
         count(*) filter (where status = 'approved')
    into v_total, v_pending, v_approved
    from public.approval_sections
   where reservation_id = p_reservation_id;

  v_next := case
    when v_total = 0 then v_current
    when v_pending > 0 then 'pending'
    when v_approved > 0 then 'approved'
    else 'rejected'
  end;

  if v_next is distinct from v_current then
    update public.reservations set status = v_next where id = p_reservation_id;
  end if;

  update public.reservation_items ri
     set return_status = 'pending'
   where ri.reservation_id = p_reservation_id
     and ri.resource_type = 'equipment'
     and ri.return_status = 'not_required'
     and exists (
       select 1 from public.approval_sections s
        where s.reservation_id = p_reservation_id
          and s.section_type = 'equipment'
          and s.status = 'approved'
     );

  return v_next;
end;
$$;

-- ---------------------------------------------------------------------------
-- process_waiting_list(): FIFO, 2 jam untuk claim (BR10, FR7).
--   1. Entri notified yang lepas expires_at jadi expired.
--   2. Jika masih ada entri notified yang aktif untuk slot bertindih, tunggu.
--   3. Jika tidak, entri waiting paling awal yang slotnya kini kosong jadi notified,
--      dengan notifikasi waiting_list_available.
-- Pulangkan id entri yang dimaklumkan, atau null.
-- security definer: perlu kemas kini entri dan cipta notifikasi untuk pengguna lain.
-- Selamat dipanggil oleh sesiapa yang login sebab slot disemak semula di sini.
-- ---------------------------------------------------------------------------
create or replace function public.process_waiting_list(
  p_resource_type text,
  p_room_id uuid,
  p_equipment_id uuid,
  p_start timestamptz,
  p_end timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.waiting_list%rowtype;
  v_resource_name text;
  v_is_free boolean;
begin
  if p_resource_type not in ('room', 'equipment') then
    raise exception 'invalid resource type: %', p_resource_type;
  end if;

  -- Satu proses pada satu masa bagi setiap resource
  perform pg_advisory_xact_lock(
    hashtext('rac_waiting_list'),
    hashtext(coalesce(p_room_id, p_equipment_id)::text)
  );

  update public.waiting_list
     set status = 'expired'
   where status = 'notified'
     and expires_at <= now()
     and resource_type = p_resource_type
     and room_id is not distinct from p_room_id
     and equipment_id is not distinct from p_equipment_id;

  if exists (
    select 1 from public.waiting_list
     where status = 'notified'
       and resource_type = p_resource_type
       and room_id is not distinct from p_room_id
       and equipment_id is not distinct from p_equipment_id
       and desired_start_at < p_end
       and desired_end_at > p_start
  ) then
    return null;
  end if;

  for v_entry in
    select * from public.waiting_list
     where status = 'waiting'
       and resource_type = p_resource_type
       and room_id is not distinct from p_room_id
       and equipment_id is not distinct from p_equipment_id
       and desired_start_at < p_end
       and desired_end_at > p_start
       and desired_start_at > now()
     order by created_at, id
     for update skip locked
  loop
    if p_resource_type = 'room' then
      v_is_free := not public.check_room_conflict(
        p_room_id, v_entry.desired_start_at, v_entry.desired_end_at, null
      );
    else
      v_is_free := public.check_equipment_available(
        p_equipment_id, v_entry.desired_start_at, v_entry.desired_end_at, null
      ) >= v_entry.desired_quantity;
    end if;

    if v_is_free then
      update public.waiting_list
         set status = 'notified',
             notified_at = now(),
             expires_at = now() + interval '2 hours'
       where id = v_entry.id;

      if p_resource_type = 'room' then
        select code || ' ' || name into v_resource_name from public.rooms where id = p_room_id;
      else
        select name into v_resource_name from public.equipments where id = p_equipment_id;
      end if;

      insert into public.notifications (
        recipient_id, type, waiting_list_id, title_ms, title_en, message_ms, message_en
      )
      values (
        v_entry.user_id,
        'waiting_list_available',
        v_entry.id,
        'Slot kini kosong',
        'Slot now available',
        coalesce(v_resource_name, '') || ' kini kosong. Tuntut dalam 2 jam.',
        coalesce(v_resource_name, '') || ' is now available. Claim it within 2 hours.'
      );

      return v_entry.id;
    end if;
  end loop;

  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak laksana: tiada fungsi boleh dipanggil oleh anon.
-- ---------------------------------------------------------------------------
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.generate_reference_number(timestamptz) from public, anon;
revoke execute on function public.check_room_conflict(uuid, timestamptz, timestamptz, uuid) from public, anon;
revoke execute on function public.check_equipment_available(uuid, timestamptz, timestamptz, uuid) from public, anon;
revoke execute on function public.recalculate_reservation_status(uuid) from public, anon;
revoke execute on function public.process_waiting_list(text, uuid, uuid, timestamptz, timestamptz) from public, anon;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.generate_reference_number(timestamptz) to authenticated;
grant execute on function public.check_room_conflict(uuid, timestamptz, timestamptz, uuid) to authenticated;
grant execute on function public.check_equipment_available(uuid, timestamptz, timestamptz, uuid) to authenticated;
grant execute on function public.recalculate_reservation_status(uuid) to authenticated;
grant execute on function public.process_waiting_list(text, uuid, uuid, timestamptz, timestamptz) to authenticated;
