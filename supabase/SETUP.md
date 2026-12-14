# Pasang Supabase dan Login Emel + Kata Laluan

Panduan untuk pemilik projek. Ikut turutan. Jangan kongsi kunci dalam chat, git atau screenshot.

## 1. Cipta projek Supabase

1. Daftar atau log masuk di https://supabase.com, kemudian tekan New project.
2. Nama: `rac-reservation`. Region: Southeast Asia (Singapore).
3. Simpan kata laluan database di tempat selamat. Sistem tidak memerlukannya.

## 2. Jalankan SQL

Buka SQL Editor, kemudian tampal dan Run setiap fail ikut turutan:

1. `supabase/migrations/20261208000100_schema.sql`
2. `supabase/migrations/20261208000200_functions.sql`
3. `supabase/migrations/20261208000300_rls.sql`
4. `supabase/seed.sql`
5. `supabase/migrations/20261209000100_booking_functions.sql` (Fasa 2)
6. `supabase/migrations/20261209000200_workflow_functions.sql` (Fasa 3 dan 4: kelulusan, batal, Confirm Return, waiting list)
7. `supabase/migrations/20261209000300_grants.sql` (hak akses table untuk Data API. Wajib: projek Supabase baharu tidak beri hak automatik)
8. `supabase/migrations/20261214000100_user_status.sql` (PRD v2.20: status aktif pengguna, Urus Pengguna)
9. `supabase/migrations/20261214000200_user_status_fix.sql` (pembaikan trigger sekatan akaun tidak aktif)
10. `supabase/migrations/20261214000300_waitlist_hold.sql` (BR10: slot dipegang 2 jam untuk orang yang dimaklumkan dalam waiting list)

Semak di Table Editor: `rooms` ada 10 baris dan `equipments` ada 5 baris. `seed.sql` selamat dijalankan semula.

## 3. Tetapan Auth dalam Supabase (PRD v2.16, v2.19)

1. Authentication > Sign In / Providers > **Email**: Enable. Matikan **Confirm email** (tiada pengesahan emel, PRD v2.19).
2. Authentication > Sign In / Providers: hidupkan **Allow new users to sign up**. Staff daftar sendiri di /register (PRD v2.19, FR1.8).
3. Authentication > Sign In / Providers > Google: Disable. SSO Google tidak digunakan lagi.
4. Authentication > Hooks > Before User Created: pilih Postgres function `public.hook_restrict_rac_domain`. Hook ini menolak emel bukan @rac.gov.my sebelum akaun dicipta. Sistem tetap menyemak emel semasa login walaupun hook tidak diaktifkan.
5. Authentication > URL Configuration: Site URL `http://localhost:3000`, ditukar ke domain Vercel bila deploy.

## 4. Cipta akaun pengguna

Cara utama: Staff daftar sendiri di /register dengan emel @rac.gov.my. Akaun terus aktif sebagai Staff (PRD v2.19).

Cara alternatif, pentadbir sistem cipta akaun:

1. Authentication > Users > **Add user** > Create new user.
2. Isi emel @rac.gov.my dan kata laluan sementara. Tandakan **Auto Confirm User**.
3. Beri emel dan kata laluan kepada pengguna secara terus (bukan melalui sistem).
4. Profil Staff dicipta automatik (trigger `handle_new_user`). Nama diambil dari borang daftar atau emel; pengguna boleh ubah di halaman Profil.

Lupa kata laluan: Admin buka Authentication > Users, pilih pengguna, kemudian tetapkan kata laluan baharu. Sistem tiada fungsi lupa atau tukar kata laluan (PRD v2.16, v2.17).

## 5. Isi .env.local

1. Salin `.env.example` ke `.env.local` dalam folder projek.
2. Project Settings > API Keys (atau Data API), kemudian isi:
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: anon key atau publishable key
   - `SUPABASE_SERVICE_ROLE_KEY`: service_role key atau secret key. Server sahaja.
3. Tutup dan buka semula `Buka-Sistem.bat`. Next.js baca `.env.local` hanya semasa mula.

Sistem tidak berjalan tanpa `.env.local`.

## 6. Akaun demo (pilihan, PRD v2.18)

1. Isi `SUPABASE_SERVICE_ROLE_KEY` dalam `.env.local` (Project Settings > API Keys > secret key).
2. Jalankan `npm run dev:accounts create`. Skrip cipta `admin.demo@rac.gov.my`, `staf1.demo@rac.gov.my` dan `staf2.demo@rac.gov.my` dengan kata laluan rawak, beserta tempahan contoh, dan tulis senarai itu ke `DEMO_ACCOUNTS` dalam `.env.local`.
3. Restart `Buka-Sistem.bat`. `/login` papar senarai akaun demo; klik satu akaun untuk isi borang.
4. Untuk Vercel: salin nilai `DEMO_ACCOUNTS` (teks JSON di antara petikan tunggal) ke Vercel > Settings > Environment Variables, kemudian Redeploy.
5. Selepas demo: padam `DEMO_ACCOUNTS` di Vercel dan Redeploy, kemudian jalankan `npm run dev:accounts reset`.

Setiap kali `create` dijalankan, kata laluan baharu dijana. Kemas kini `DEMO_ACCOUNTS` di Vercel jika anda jalankan semula.

## 7. Tetapkan Admin pertama

1. Cipta akaun anda (bahagian 4). Profil Staff dicipta automatik.
2. SQL Editor, gantikan dengan emel sebenar:

```sql
update public.profiles set role = 'admin' where email = 'nama@rac.gov.my';
```

3. Sign Out dan log masuk semula. Admin terus dibawa ke Laporan.

Tiada UI untuk tukar peranan (PRD BR1).

## 8. Uji ringkas

- Login dengan akaun @rac.gov.my dan kata laluan betul: masuk ke Kalendar sebagai Staff.
- Kata laluan salah: mesej "Emel atau kata laluan salah".
- Emel bukan @rac.gov.my: mesej "Emel tidak dibenarkan".
- Profil: ubah nama dan Simpan, kemudian refresh. Nama kekal dan header turut berubah.
