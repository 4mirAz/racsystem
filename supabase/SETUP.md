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

Semak di Table Editor: `rooms` ada 10 baris dan `equipments` ada 5 baris. `seed.sql` selamat dijalankan semula.

## 3. Tetapan Auth dalam Supabase (PRD v2.16)

1. Authentication > Sign In / Providers > **Email**: Enable. Matikan **Confirm email** (akaun dicipta oleh Admin, bukan didaftar sendiri).
2. Authentication > Sign In / Providers: matikan **Allow new users to sign up**. Tiada pendaftaran awam (PRD BR1).
3. Authentication > Sign In / Providers > Google: Disable. SSO Google tidak digunakan lagi.
4. Authentication > Hooks > Before User Created: pilih Postgres function `public.hook_restrict_rac_domain`. Hook ini menolak emel bukan @rac.gov.my sebelum akaun dicipta. Sistem tetap menyemak emel semasa login walaupun hook tidak diaktifkan.
5. Authentication > URL Configuration: Site URL `http://localhost:3000`, ditukar ke domain Vercel bila deploy.

## 4. Cipta akaun pengguna

Tiada halaman daftar dalam sistem. Admin cipta setiap akaun:

1. Authentication > Users > **Add user** > Create new user.
2. Isi emel @rac.gov.my dan kata laluan sementara. Tandakan **Auto Confirm User**.
3. Beri emel dan kata laluan kepada pengguna secara terus (bukan melalui sistem).
4. Profil Staff dicipta automatik (trigger `handle_new_user`). Nama diambil dari emel; pengguna boleh ubah di halaman Profil.

Lupa kata laluan: Admin buka Authentication > Users, pilih pengguna, kemudian tetapkan kata laluan baharu. Sistem tiada fungsi lupa atau tukar kata laluan (PRD v2.16).

## 5. Isi .env.local

1. Salin `.env.example` ke `.env.local` dalam folder projek.
2. Project Settings > API Keys (atau Data API), kemudian isi:
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: anon key atau publishable key
   - `SUPABASE_SERVICE_ROLE_KEY`: service_role key atau secret key. Server sahaja.
3. Tutup dan buka semula `Buka-Sistem.bat`. Next.js baca `.env.local` hanya semasa mula.

Sistem tidak berjalan tanpa `.env.local`.

## 6. Tetapkan Admin pertama

1. Cipta akaun anda (bahagian 4). Profil Staff dicipta automatik.
2. SQL Editor, gantikan dengan emel sebenar:

```sql
update public.profiles set role = 'admin' where email = 'nama@rac.gov.my';
```

3. Sign Out dan log masuk semula. Admin terus dibawa ke Laporan.

Tiada UI untuk tukar peranan (PRD BR1).

## 7. Uji ringkas

- Login dengan akaun @rac.gov.my dan kata laluan betul: masuk ke Kalendar sebagai Staff.
- Kata laluan salah: mesej "Emel atau kata laluan salah".
- Emel bukan @rac.gov.my: mesej "Emel tidak dibenarkan".
- Profil: ubah nama dan Simpan, kemudian refresh. Nama kekal dan header turut berubah.
