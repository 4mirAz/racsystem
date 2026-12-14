-- PRD v2.20 (FR13): Admin nyahaktif pengguna yang berhenti, aktif semula, dan lihat sejarah pengguna.
-- Nyahaktif bukan padam: profil, tempahan dan log kekal supaya laporan dan sejarah tidak terjejas.
-- Kod ralat (message): RAC_NOT_ADMIN, RAC_SELF, RAC_INVALID, RAC_REASON_REQUIRED, RAC_INACTIVE_USER.

-- ---------------------------------------------------------------------------
-- profiles: status akaun
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column is_active boolean not null default true,
  add column deactivated_at timestamptz,
  add column deactivated_by uuid references public.profiles (id) on delete set null,
  add column deactivation_reason text;

alter table public.profiles
  add constraint profiles_deactivated_at_check check (is_active or deactivated_at is not null);

-- ---------------------------------------------------------------------------
-- activity_logs: pengguna yang menjadi sasaran tindakan Admin (nyahaktif / aktif semula)
-- ---------------------------------------------------------------------------
alter table public.activity_logs
  add column target_user_id uuid references public.profiles (id) on delete set null;

create index activity_logs_actor_created_idx on public.activity_logs (actor_id, created_at desc);
create index activity_logs_target_created_idx on public.activity_logs (target_user_id, created_at desc)
  where target_user_id is not null;

-- ---------------------------------------------------------------------------
-- is_admin(): Admin yang dinyahaktif hilang semua hak Admin (RLS dan fungsi).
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
    where id = (select auth.uid()) and role = 'admin' and is_active
  );
$$;

-- ---------------------------------------------------------------------------
-- Sekatan di database: akaun tidak aktif tidak boleh menempah atau masuk waiting list,
-- walaupun Server Action dipintas.
-- ---------------------------------------------------------------------------
create or replace function public.rac_block_inactive_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := case tg_table_name when 'reservations' then new.requester_id else new.user_id end;
begin
  if exists (select 1 from public.profiles where id = v_user_id and not is_active) then
    raise exception 'RAC_INACTIVE_USER';
  end if;
  return new;
end;
$$;

create trigger reservations_block_inactive_user
  before insert on public.reservations
  for each row execute function public.rac_block_inactive_user();

create trigger waiting_list_block_inactive_user
  before insert on public.waiting_list
  for each row execute function public.rac_block_inactive_user();

-- ---------------------------------------------------------------------------
-- set_user_active(): Admin sahaja. Tidak boleh ubah akaun sendiri.
-- Nyahaktif: sebab wajib, tempahan akan datang (pending / approved) dibatalkan dan slot
-- dibebaskan kepada waiting list, entri waiting list pengguna ditamatkan.
-- Tempahan yang sedang berlangsung dan peralatan belum dipulangkan tidak diubah.
-- Pulangkan bilangan tempahan yang dibatalkan.
-- ---------------------------------------------------------------------------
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
  if not public.is_admin() then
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

-- ---------------------------------------------------------------------------
-- Hak laksana
-- ---------------------------------------------------------------------------
revoke execute on function public.rac_block_inactive_user() from public, anon, authenticated;
revoke execute on function public.set_user_active(uuid, boolean, text) from public, anon;
grant execute on function public.set_user_active(uuid, boolean, text) to authenticated;
