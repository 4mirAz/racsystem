# ARCHITECTURE.md - Shared Resource Reservation System for RAC

Versi: 2.0
Sumber utama: PRD.md
Peraturan: Jika bercanggah, PRD.md menang. Jangan tambah feature luar PRD.

## 1. Gambaran Keseluruhan

Sistem web berpusat untuk tempah Bilik Mesyuarat dan Peralatan IT di RAC.
Satu tempahan boleh campur 1 bilik + banyak equipment dalam satu borang.
Admin lulus atau tolak bahagian bilik dan bahagian equipment secara berasingan.
Notifikasi dalam sistem sahaja. Tiada emel, WhatsApp atau SMS.

## 2. Tech Stack Tetap

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js App Router + TypeScript |
| UI | Tailwind CSS + shadcn/ui |
| Backend | Supabase (Postgres + Auth + Storage + Realtime) |
| Hosting | Vercel Hobby / Free Tier |
| Bahasa UI | BM / EN, fail ms.json dan en.json |
| Tema | Light / Dark |

Jangan tukar stack tanpa kebenaran pemilik projek. Jangan tambah backend lain, jangan tambah library kalendar berbayar, jangan tambah servis emel.

## 3. Prinsip Seni Bina

1. PRD adalah kontrak. Kod ikut PRD, bukan sebaliknya.
2. Logik kritikal di server. Frontend hanya papar dan hantar input.
3. Double booking mustahil di database. Guna transaction + semakan overlap dalam Server Action.
4. Semua query ikut auth.uid(). RLS ON untuk semua table.
5. Elak query N+1. Elak cron berat. Realtime hanya untuk notifikasi dan status tempahan.
6. Semua string UI dari fail terjemahan. Jangan hardcode string dalam komponen.
7. RAD: Prototype, Uji, Baiki, Ulang. Buat satu fasa, uji, baru teruskan.

## 4. Struktur Folder

```
app/
  (auth)/login/page.tsx
  (staff)/calendar/page.tsx
  (staff)/bookings/page.tsx
  (staff)/bookings/[id]/page.tsx
  (staff)/bookings/new/page.tsx
  (staff)/bookings/new/room/[roomId]/page.tsx
  (staff)/bookings/new/equipment/page.tsx
  (staff)/resources/page.tsx
  (staff)/waiting-list/page.tsx
  (staff)/notifications/page.tsx
  (staff)/profile/page.tsx
  (admin)/admin/approvals/page.tsx
  (admin)/admin/resources/page.tsx
  (admin)/admin/users/page.tsx, [id]/page.tsx
  (admin)/reports/page.tsx
  layout.tsx
  globals.css
components/
  ui/ (shadcn/ui)
  calendar/
  bookings/
  resources/
  notifications/
  layout/
lib/
  supabase/client.ts
  supabase/server.ts
  utils.ts
  validations.ts
  constants.ts
actions/
  auth.ts
  profile.ts
  bookings.ts
  availability.ts
  calendar.ts
  waiting-list.ts
  notifications.ts
  resources.ts
  approvals.ts
  reports.ts
messages/
  ms.json
  en.json
supabase/
  migrations/
  seed.sql
```

Jangan cipta folder pages/. Guna App Router sahaja.

## 5. Routing dan Akses

| Laluan | Siapa | Nota |
| --- | --- | --- |
| /login | Public | Satu butang Sign in with RAC email sahaja |
| /calendar | Staff, Admin Bilik, Admin IT | Staff nampak Reserved untuk orang lain. Kedua-dua Admin nampak semua |
| /bookings | Staff | Tempahan sendiri sahaja |
| /bookings/new | Staff | Pilih jenis tempahan: bilik atau peralatan sahaja |
| /bookings/new/room/[roomId] | Staff | Pilih tarikh dan slot bilik, peralatan sebagai add-on |
| /bookings/new/equipment | Staff | Borang peralatan sahaja, tiada pilihan bilik |
| /bookings/[id] | Staff pemilik, Admin | Staff lain tidak boleh akses |
| /resources | Staff | Katalog, resource inactive disembunyikan. Admin dihantar ke /admin/resources |
| /waiting-list | Staff | Senarai sendiri |
| /notifications | Staff, Admin | Senarai sendiri |
| /profile | Staff, Admin | Edit profil sendiri |
| /admin/approvals | Admin Bilik, Admin IT | Satu senarai Perlu Tindakan (?type=approval / cancellation / return). Ditapis ikut bahagian; pemulangan untuk Admin IT sahaja (v2.25) |
| /admin/resources | Admin Bilik, Admin IT | Admin Bilik urus bilik, Admin IT urus equipment (v2.25), dengan status semasa (kosong / digunakan, baki unit) |
| /admin/maintenance | Admin Bilik, Admin IT | PRD v2.26 (FR8.6): jadual penyelenggaraan ikut jenis resource Admin, tab Akan datang / Sejarah |
| /admin/users | Admin IT sahaja (v2.25) | PRD v2.20: senarai pengguna, nyahaktif / aktif semula |
| /admin/users/[id] | Admin IT sahaja (v2.25) | Maklumat akaun, sejarah tempahan dan log aktiviti pengguna |
| /reports | Admin sahaja | Halaman utama Admin: ringkasan hari ini, laporan bulanan + export CSV |

Semua laluan selain /login perlukan sesi. /admin/* dan /reports semak peranan admin di server, bukan di frontend sahaja. proxy.ts hanya segarkan sesi. Semakan sebenar dalam layout Server Component dan dalam setiap Server Action.

Admin tidak buat tempahan dari kalendar. Admin tidak ada laluan /bookings/new.

## 6. Aliran Auth (PRD v2.16, v2.19, v2.23)

1. Staff daftar di /register (FR1.8). Server Action signUp validasi Zod (emel @rac.gov.my, kata laluan 8 hingga 72 aksara), kemudian supabase.auth.signUp dengan full_name dalam metadata. Confirm email dimatikan, jadi sesi terus dipulangkan dan pengguna dibawa ke /calendar. Pentadbir sistem juga boleh cipta akaun di Supabase Dashboard.
2. Pengguna isi emel dan kata laluan di /login. Server Action signIn semak emel @rac.gov.my, kemudian supabase.auth.signInWithPassword.
3. Supabase sahkan kata laluan (di-hash oleh Supabase Auth) dan pulangkan sesi.
4. Server semak emel berakhir dengan @rac.gov.my dan profil wujud. Jika tidak, tunjuk ralat dan tamatkan sesi.
5. Bila akaun dicipta, trigger handle_new_user cipta profil dengan peranan staff.
6. Redirect: Staff ke /calendar, Admin ke /reports.
7. Peranan disimpan dalam table profiles, bukan dalam metadata Auth sahaja.
8. Sign Out tamatkan sesi.
9. proxy.ts segarkan sesi Supabase pada setiap request. Ia tidak buat semakan peranan.
10. Lapisan tambahan: Auth Hook Before User Created (public.hook_restrict_rac_domain) tolak akaun bukan @rac.gov.my sebelum dicipta. Semakan di langkah 4 kekal walaupun hook tidak diaktifkan.

11. Lupa kata laluan (PRD v2.23, FR1.9): Server Action requestPasswordReset (actions/password-reset.ts) cari profil aktif, jana pautan pemulihan dengan auth.admin.generateLink (service role, server sahaja) dan hantar emel melalui lib/email. Pautan menuju /auth/confirm?token_hash=...&type=recovery, route handler panggil verifyOtp (cookie sesi diset) dan bawa ke /reset-password. Server Action updatePassword panggil auth.updateUser, kemudian signOut dan redirect ke /login?reset=success.

Tiada pengesahan emel dan tiada kelulusan akaun semasa daftar. Tiada tukar kata laluan dari halaman Profil. Tiada akaun demo hardcode. Tiada kelulusan akaun pending atau suspended.

Peranan Admin ditetapkan oleh pentadbir sistem terus dalam database. Peranan (PRD v2.25): staff, room_admin (Admin Bilik) dan it_admin (Admin IT); is_admin() benar untuk kedua-dua Admin, is_room_admin() dan is_it_admin() untuk tindakan ikut bahagian. Laluan /admin/users (PRD v2.20, FR13) untuk Admin IT sahaja, hanya untuk nyahaktif, aktif semula dan sejarah pengguna; tiada ubah peranan. getCurrentUser dan completeSignIn anggap akaun is_active = false sebagai tiada sesi; trigger rac_block_inactive_user sekat tempahan dan waiting list di database.

## 7. Aliran Data

1. Page adalah Server Component bila boleh.
2. Data diambil melalui Server Action atau Supabase Server Client.
3. Mutasi hanya melalui Server Action dalam actions/.
4. Setiap Server Action: semak sesi, semak peranan, validasi input dengan Zod, jalankan logik, tulis activity log, pulangkan hasil standard.
5. Client Component hanya untuk interaksi: kalendar, dialog, toggle bahasa dan tema, borang.
6. Jangan panggil Supabase terus dari Client Component untuk mutasi.

## 8. Supabase

Guna 3 client yang jelas:

- Server Client: untuk Server Component dan Server Action. Boleh baca sesi dari cookie.
- Browser Client: untuk baca ringan dan Realtime notifikasi sahaja.
- Admin Client: hanya bila perlu untuk operasi sistem dalam Server Action yang sudah disahkan admin. Jangan dedahkan service role key ke client.

Storage: satu bucket resource-images untuk gambar bilik dan equipment. Mampat sebelum upload, had 1MB. Gambar adalah pilihan.

Realtime: subscribe channel notifications sahaja, tapis ikut recipient_id = auth.uid(). Jangan subscribe semua table.

## 9. Kalendar dan Availability

Kalendar default Week. Boleh tukar Day dan Month. Waktu paparan dan tempahan 08:00 hingga 17:00 (PRD v2.22), disemak juga di server.
Mobile 360px auto guna Day view. Desktop guna Week.

Peraturan paparan:

- Staff: tempahan sendiri tunjuk penuh dan diserlahkan. Tempahan orang lain tunjuk Reserved sahaja, tanpa nama dan tajuk. Slot kosong akan datang boleh diklik untuk buka borang.
- Admin: nampak semua tajuk dan peminta. Tidak boleh booking dari kalendar.
- Blok warna ikut status bahagian kelulusan resource itu: pending, approved. Bahagian ditolak tidak dipaparkan.
- Resource bukan active tunjuk notis dan tidak boleh ditempah.
- Untuk equipment, blok tidak bermakna penuh. Slot boleh ditempah selagi ada unit.

Conflict check mesti di Server Action dalam transaction. Lihat DATABASE.md dan API_CONTRACT.md untuk formula overlap.

## 10. Waiting List dan Notifikasi

Waiting list FIFO ikut created_at. Bila slot kosong sebab batal atau tolak, entri waiting pertama jadi notified dengan expires_at = sekarang + 2 jam.

Tamat tempoh diproses secara malas: bila halaman waiting list dibuka atau bila slot baru kosong, semak entri notified yang sudah lepas expires_at, tandakan expired, dan maklumkan orang seterusnya. Boleh tambah cron ringan jika perlu, tetapi jangan cron berat.

Notifikasi 7 jenis sahaja (booking_updated, PRD v2.24), dicipta oleh fungsi SQL. Salinan emel (PRD v2.23) guna corak outbox: selepas setiap Server Action yang mengubah tempahan dan selepas run_maintenance, server jadualkan flushEmailOutbox() dengan after() (lib/email/outbox.ts). Fungsi claim_email_outbox ambil baris belum diemel dengan `for update skip locked`, server hantar melalui Gmail SMTP (nodemailer, lib/email/mailer.ts) dan tanda emailed_at. Gagal = pegangan dilepaskan dan dicuba semula pada flush seterusnya (maks 3). Tanpa SMTP_USER dan SMTP_PASS, emel dilangkau dan sistem berjalan seperti biasa. EMAIL_TEST_INBOX hala semua emel ke satu peti ujian.

## 11. Dwibahasa dan Tema

- Semua string UI dalam messages/ms.json dan messages/en.json.
- Toggle di header. Default ikut bahasa pelayar, jika tiada, BM.
- Pilihan bahasa dan tema disimpan dalam profiles dan kekal selepas login semula.
- Tukar bahasa dan tema serta merta tanpa reload penuh bila boleh.
- Dark Mode guna CSS variables ikut DESIGN_SYSTEM.md. Default Light.
- Tarikh dan masa format ikut bahasa dipilih, tetapi nilai disimpan sebagai timestamptz UTC di database.

## 12. Prestasi dan Free Tier

- Kalendar Week load kurang 2 saat dalam rangkaian biasa. Conflict check kurang 500ms.
- Guna index pada start_at, end_at, status, requester_id, recipient_id.
- Elak SELECT *. Pilih lajur yang perlu sahaja.
- Pagination untuk My Bookings, Notifications, Activity Logs.
- Gambar dimampat di client sebelum upload.
- Jangan fetch semua tempahan untuk kira laporan. Guna query agregat di database.

## 13. Keselamatan

- RLS ON untuk semua table.
- Jangan simpan kata laluan dalam table sendiri. Auth melalui Supabase Auth sahaja.
- Semua Server Action semak sesi dan peranan.
- Validasi di server walaupun frontend sudah validasi.
- Jangan dedahkan service_role key, jangan log emel penuh dalam log awam, jangan dedahkan butiran tempahan orang lain kepada Staff.
- Input kuantiti, tarikh dan teks mesti divalidasi dan dibersihkan.

## 14. Deployment

- Vercel untuk frontend Next.js.
- Supabase untuk database, auth dan storage.
- Environment variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (server sahaja), NEXT_PUBLIC_SITE_URL.
- Jangan commit .env. Sediakan .env.example dengan nama pembolehubah sahaja, tanpa nilai sebenar.

## 15. Ujian Penerimaan

Sebelum kata siap, uji:

1. Dua tempahan serentak untuk bilik sama pada masa bertindih, satu sahaja berjaya.
2. Tempahan campur bilik + equipment ada dua approval section dan status keseluruhan ikut BR7.
3. Staff hanya nampak Reserved untuk tempahan orang lain.
4. Reject tanpa sebab ditolak.
5. Waiting list FIFO, 2 jam claim, orang seterusnya dimaklumkan.
6. Cancel lebih 24 jam terus, kurang 24 jam perlu mohon dan Admin sahkan (PRD v2.27).
7. Hanya Admin IT boleh Confirm Return (PRD v2.25).
8. Resource bukan active tidak boleh ditempah walaupun dipanggil terus dari Server Action.
9. Hanya Admin boleh akses /reports dan export CSV.
10. Toggle BM/EN dan Dark Mode berfungsi di semua halaman utama.
