-- Fasa 1: Row Level Security ikut DATABASE.md Section 13.
-- RLS ON untuk semua table. Semua polisi guna auth.uid() dan peranan dari profiles (public.is_admin()).
-- (select auth.uid()) dibungkus select supaya dinilai sekali bagi setiap query.

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.equipments enable row level security;
alter table public.reservations enable row level security;
alter table public.approval_sections enable row level security;
alter table public.reservation_items enable row level security;
alter table public.waiting_list enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- Pengguna tanpa sesi tidak boleh sentuh apa-apa table
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- profiles: baca sendiri, Admin baca semua. Kemas kini sendiri sahaja.
-- role dan email tidak boleh diubah dari client: hak lajur dihadkan.
-- Tiada insert (trigger handle_new_user) dan tiada delete.
-- ---------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, department, phone, language, theme) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- rooms, equipments: semua yang login baca yang bukan inactive. Admin baca semua.
-- Admin sahaja tambah dan kemas kini. Padam = status inactive, jadi tiada delete.
-- ---------------------------------------------------------------------------
create policy rooms_select on public.rooms
  for select to authenticated
  using (status <> 'inactive' or public.is_admin());

create policy rooms_insert_admin on public.rooms
  for insert to authenticated
  with check (public.is_admin());

create policy rooms_update_admin on public.rooms
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy equipments_select on public.equipments
  for select to authenticated
  using (status <> 'inactive' or public.is_admin());

create policy equipments_insert_admin on public.equipments
  for insert to authenticated
  with check (public.is_admin());

create policy equipments_update_admin on public.equipments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke delete on public.rooms, public.equipments from authenticated;

-- ---------------------------------------------------------------------------
-- reservations: peminta baca sendiri, Admin baca semua. Staff tidak boleh baca tempahan orang lain.
-- Insert oleh pemilik sahaja dengan status pending.
-- Update oleh Admin sahaja. Aliran batal Staff (BR9) melalui fungsi server dalam Fasa 3.
-- ---------------------------------------------------------------------------
create policy reservations_select on public.reservations
  for select to authenticated
  using (requester_id = (select auth.uid()) or public.is_admin());

create policy reservations_insert_own on public.reservations
  for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'pending'
    and cancelled_at is null
    and cancelled_by is null
  );

create policy reservations_update_admin on public.reservations
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke delete on public.reservations from authenticated;

-- ---------------------------------------------------------------------------
-- approval_sections, reservation_items: ikut akses tempahan induk.
-- Pemilik boleh tambah semasa cipta tempahan (pending sahaja). Admin sahaja buat keputusan dan Confirm Return.
-- ---------------------------------------------------------------------------
create policy approval_sections_select on public.approval_sections
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.reservations r
       where r.id = reservation_id and r.requester_id = (select auth.uid())
    )
  );

create policy approval_sections_insert_own on public.approval_sections
  for insert to authenticated
  with check (
    status = 'pending'
    and decided_by is null
    and decided_at is null
    and exists (
      select 1 from public.reservations r
       where r.id = reservation_id
         and r.requester_id = (select auth.uid())
         and r.status = 'pending'
    )
  );

create policy approval_sections_update_admin on public.approval_sections
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy reservation_items_select on public.reservation_items
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.reservations r
       where r.id = reservation_id and r.requester_id = (select auth.uid())
    )
  );

create policy reservation_items_insert_own on public.reservation_items
  for insert to authenticated
  with check (
    return_status = 'not_required'
    and returned_at is null
    and returned_confirmed_by is null
    and exists (
      select 1 from public.reservations r
       where r.id = reservation_id
         and r.requester_id = (select auth.uid())
         and r.status = 'pending'
    )
  );

-- FR9.3: hanya Admin boleh Confirm Return
create policy reservation_items_update_admin on public.reservation_items
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke delete on public.approval_sections, public.reservation_items from authenticated;

-- ---------------------------------------------------------------------------
-- waiting_list: pengguna baca dan urus entri sendiri. Admin baca untuk kiraan.
-- Pengguna hanya boleh tukar entri sendiri ke left atau claimed.
-- Status notified dan expired ditetapkan oleh process_waiting_list sahaja.
-- ---------------------------------------------------------------------------
create policy waiting_list_select on public.waiting_list
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy waiting_list_insert_own on public.waiting_list
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'waiting'
    and notified_at is null
    and expires_at is null
    and claimed_at is null
  );

create policy waiting_list_update_own on public.waiting_list
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and status in ('left', 'claimed'));

revoke delete on public.waiting_list from authenticated;
revoke update on public.waiting_list from authenticated;
grant update (status, claimed_at) on public.waiting_list to authenticated;

-- ---------------------------------------------------------------------------
-- notifications: penerima sahaja baca dan tandakan baca.
-- Cipta notifikasi untuk pengguna lain dibuat di server (fungsi security definer), bukan dari client.
-- ---------------------------------------------------------------------------
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy notifications_update_own on public.notifications
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

revoke insert, update, delete on public.notifications from authenticated;
grant update (is_read) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- activity_logs: Admin sahaja baca. Pengguna tulis log tindakan sendiri sahaja.
-- ---------------------------------------------------------------------------
create policy activity_logs_select_admin on public.activity_logs
  for select to authenticated
  using (public.is_admin());

create policy activity_logs_insert_own on public.activity_logs
  for insert to authenticated
  with check (actor_id = (select auth.uid()));

revoke update, delete on public.activity_logs from authenticated;
