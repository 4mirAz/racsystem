-- Hak akses table untuk peranan Data API (authenticated, service_role).
-- Projek Supabase baharu tidak lagi beri hak automatik kepada table yang dicipta melalui SQL Editor,
-- jadi semua hak ditulis jelas di sini. RLS (20261208000300_rls.sql) masih menapis baris.
-- Selamat dijalankan semula.

grant usage on schema public to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- authenticated: baca semua table, RLS tentukan baris yang dipulangkan
-- ---------------------------------------------------------------------------
grant select on
  public.profiles,
  public.rooms,
  public.equipments,
  public.reservations,
  public.approval_sections,
  public.reservation_items,
  public.waiting_list,
  public.notifications,
  public.activity_logs
to authenticated;

-- Insert: polisi RLS hadkan kepada Admin (rooms, equipments) atau pemilik (yang lain)
grant insert on
  public.rooms,
  public.equipments,
  public.reservations,
  public.approval_sections,
  public.reservation_items,
  public.waiting_list,
  public.activity_logs
to authenticated;

-- Update penuh: polisi RLS hadkan kepada Admin
grant update on
  public.rooms,
  public.equipments,
  public.reservations,
  public.approval_sections,
  public.reservation_items
to authenticated;

-- Update lajur tertentu sahaja (sama seperti 20261208000300_rls.sql)
grant update (full_name, department, phone, language, theme) on public.profiles to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant update (status, claimed_at) on public.waiting_list to authenticated;

-- Tiada delete untuk authenticated (soft delete resource, tiada padam tempahan)

-- ---------------------------------------------------------------------------
-- service_role: server sahaja (skrip dev:accounts). Pintas RLS, jangan guna di browser.
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
