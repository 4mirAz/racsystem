# AGENTS.md - Arahan Untuk AI Agent (Antigravity / Claude / Copilot)

Baca fail ini dulu sebelum tulis sebarang kod. Fail ini mengawal cara kau bekerja untuk projek ini.

## 1. Sumber Kebenaran - Turutan

Jika ada percanggahan, ikut turutan ini:

1. PRD.md - menang atas semua
2. DATABASE.md
3. API_CONTRACT.md
4. ARCHITECTURE.md
5. DESIGN_SYSTEM.md

Jangan ikut prototaip HTML lama, jangan ikut SRS lama, jangan ikut ingatan kau tentang versi 1.0. PRD v2.0 adalah yang terkini.

## 2. Peranan Kau

Kau adalah pembantu pembangunan untuk projek FYP ini. Tugas kau: bina sistem ikut PRD 100%, dalam fasa kecil, boleh diuji, tanpa tambah feature luar.

Jangan jadi pereka produk. Jangan cadang feature baru kecuali pemilik projek tanya. Jika pemilik minta feature luar PRD, beritahu ia luar skop dan minta pengesahan bertulis dalam PRD sebelum buat.

## 3. Peraturan Keras - Jangan Buat

Jangan buat langsung, walaupun nampak logik:

- Kelulusan akaun, status pending atau suspended untuk pengguna, pengesahan emel semasa daftar (halaman /register dibenarkan, PRD v2.19)
- Ubah peranan atau padam akaun dari UI (/admin/users hanya untuk nyahaktif, aktif semula dan sejarah pengguna, PRD v2.20)
- Tukar kata laluan dari halaman Profil (reset kata laluan melalui emel di /forgot-password dibenarkan, PRD v2.23), akaun demo atau kata laluan hardcode dalam kod (senarai akaun demo dari DEMO_ACCOUNTS dibenarkan, PRD v2.18) (login emel + kata laluan dibenarkan mulai PRD v2.16)
- Notifikasi WhatsApp, SMS (salinan notifikasi ke emel dibenarkan, PRD v2.23)
- Hantar semula bahagian yang ditolak. Staff buat tempahan baharu.
- Bayaran, denda, invoicing
- Integrasi Google Calendar, Outlook
- Recurring booking automatik (corak mingguan atau bulanan). Pilihan beberapa tarikh secara manual dibenarkan ikut PRD FR3.8.
- Booking untuk pihak luar RAC atau public
- Chat dalam sistem, video call
- App iOS atau Android native
- PDF dijana di server atau library PDF. Export Report (PDF) melalui dialog cetak pelayar dibenarkan untuk Admin di /reports (PRD v2.21, FR10.5).
- Sebarang peranan selain staff, room_admin dan it_admin (PRD v2.25).

Jika kau terjumpa kod lama yang buat perkara di atas, buang. Jangan komen sahaja. Jangan sembunyi dengan flag.

## 4. Peraturan Keras - Mesti Buat

- Hanya emel @rac.gov.my boleh daftar dan login (emel + kata laluan melalui Supabase Auth, PRD v2.16 dan v2.19).
- Profil cipta automatik dengan peranan staff semasa daftar melalui trigger handle_new_user.
- Peranan admin ditetapkan terus dalam database. Tiada UI ubah peranan.
- Staff hanya nampak Reserved untuk tempahan orang lain. Tiada nama, tiada tajuk.
- Admin (room_admin dan it_admin) nampak semua butiran. Admin tidak boleh booking dari kalendar.
- Admin Bilik putuskan bahagian bilik dan urus bilik. Admin IT putuskan bahagian equipment, urus equipment dan urus pengguna. Kedua-dua nampak semua laporan (PRD v2.25).
- Tempahan campur bilik + equipment mesti ada dua approval section dan status keseluruhan ikut BR7.
- Tolak wajib ada sebab. Tanpa sebab, tolak di server.
- Waiting list FIFO, 2 jam claim, lepas itu expired dan orang seterusnya dimaklumkan.
- Cancel lebih 24 jam terus. Kurang 24 jam mohon + sebab, Admin sahkan (PRD v2.27).
- Telefon wajib sebelum menempah, disemak di server. Tempahan beberapa tarikh melangkau tarikh bertindih sahaja (PRD v2.27).
- Hanya Admin IT boleh Confirm Return (PRD v2.25).
- Resource bukan active tidak boleh ditempah, termasuk semakan di server.
- Jadual penyelenggaraan (PRD v2.26): tempoh menyekat tempahan di server, tempahan bertindih dibatalkan dengan notifikasi, status resource maintenance lalu active secara automatik.
- 7 jenis notifikasi dalam sistem (booking_updated ditambah PRD v2.24), dengan salinan ke emel penerima (PRD v2.23). SMTP App Password hanya dalam pemboleh ubah persekitaran.
- Kalendar Week default, boleh tukar Day dan Month.
- Toggle BM/EN dan Dark Mode berfungsi di semua halaman utama.
- Laporan, CSV dan PDF hanya Admin. Booking Conflict Rate dikira sebenar, bukan nilai tetap 0.
- Tiada kata laluan atau akaun demo hardcode dalam kod. Akaun demo hanya dari DEMO_ACCOUNTS (PRD v2.18).

## 5. Cara Kerja - Satu Fasa Pada Satu Masa

1. Baca PRD.md dan fail berkaitan untuk fasa itu sahaja.
2. Senaraikan fail yang akan diubah atau dicipta sebelum mula kod.
3. Tulis kod untuk fasa itu sahaja.
4. Jalankan semakan: TypeScript, lint, dan uji aliran utama.
5. Senaraikan apa yang diubah, apa yang perlu diuji manual, dan apa yang belum siap.
6. Berhenti dan tunggu pemilik sahkan sebelum terus ke fasa seterusnya.

Fasa yang dicadangkan:

- Fasa 0: Cleanup kod lama + setup
- Fasa 1: Database + Auth + Profile
- Fasa 2: Resources + Availability + Booking + Calendar
- Fasa 3: Admin Approvals + Cancel + Returns
- Fasa 4: Waiting List + Notifications
- Fasa 5: Reports + Dashboard + i18n + Dark Mode
- Fasa 6: Ujian penerimaan ikut Definition of Done

Jangan gabung semua fasa dalam satu jawapan.

## 6. Standard Kod

- TypeScript strict. Tiada any tanpa sebab. Jika guna any, tulis komen kenapa.
- Semua Server Action dalam actions/. Setiap satu semak sesi, semak peranan, validasi Zod, transaction bila perlu, tulis activity log, cipta notification.
- Jangan panggil Supabase mutasi dari Client Component.
- Semua string UI dari messages/ms.json dan en.json. Jangan hardcode string BM atau EN dalam komponen.
- Nama pembolehubah dan fungsi dalam English. Komen boleh dalam BM ringkas.
- Jangan guna console.log untuk data sensitif. Jangan log emel penuh atau token.
- Elak query N+1. Pilih lajur yang perlu sahaja.
- Guna komponen shadcn/ui yang sedia ada. Jangan cipta komponen pendua.
- Warna status ikut DESIGN_SYSTEM.md. Jangan cipta palet baru.

## 7. Standard Database

- RLS ON untuk semua table.
- Semua polisi guna auth.uid() dan semakan role dari profiles.
- Jangan bypass RLS dari client. Service role key hanya di server.
- Masa simpan sebagai timestamptz UTC.
- Simpan created_at, decided_at, cancelled_at untuk ukur FYP: masa booking, masa approval, kadar double booking, skor SUS.
- Soft delete untuk resource: status jadi inactive, bukan delete fizikal.

## 8. Cara Jawab Soalan Atau Ralat

- Jika tidak pasti, kata tidak pasti dan rujuk bahagian PRD yang berkaitan. Jangan reka.
- Jika ralat, tunjuk fail, fungsi dan punca. Jangan ubah logik PRD untuk selesaikan ralat.
- Jika pemilik minta sesuatu yang bercanggah dengan PRD, beritahu bahagian PRD yang bercanggah dan minta pengesahan untuk kemas kini PRD dulu.
- Selepas setiap fasa, terangkan dalam 5 point: apa diubah, kenapa, fail mana, cara uji, apa belum siap. Ini untuk viva FYP pemilik.

## 9. Senarai Semak Sebelum Kata Siap

Semak semua ini ikut PRD Section 12:

- [ ] Hanya emel @rac.gov.my boleh daftar dan login. /register cipta akaun Staff terus aktif. Profil Staff dicipta automatik.
- [ ] Admin ditetapkan dalam database. /admin/users hanya nyahaktif, aktif semula dan sejarah, untuk Admin IT sahaja (PRD v2.20, v2.25).
- [ ] Akaun tidak aktif tidak boleh log masuk atau menempah. Tempahan akan datangnya dibatalkan, sejarah kekal.
- [ ] Tak boleh buat tempahan bertindih untuk resource sama, diuji dengan 2 tempahan serentak.
- [ ] Tempahan campur bilik + equipment ada dua bahagian kelulusan dan status keseluruhan betul ikut BR7.
- [ ] Staff hanya nampak Reserved untuk tempahan orang lain.
- [ ] Rejection tanpa sebab ditolak oleh sistem.
- [ ] Waiting list: orang pertama dapat notifikasi, ada 2 jam untuk claim, kemudian orang seterusnya.
- [ ] Cancel lebih 24 jam terus, kurang 24 jam perlu mohon + sebab, Admin sahkan (PRD v2.27).
- [ ] Laporan Penggunaan Sumber, Pinjaman & Pemulangan dan Penyelenggaraan boleh dieksport ke CSV (PRD v2.27).
- [ ] Hanya Admin IT boleh Confirm Return. Admin Bilik dan Admin IT hanya nampak dan putuskan bahagian sendiri (PRD v2.25).
- [ ] Resource bukan active tidak boleh ditempah termasuk semakan di server.
- [ ] Jadual penyelenggaraan sekat tempahan dalam tempohnya, batal tempahan bertindih dan tukar status resource secara automatik (PRD v2.26).
- [ ] 7 jenis notifikasi dalam sistem berfungsi, salinan emel diterima (PRD v2.23, v2.24).
- [ ] Staff boleh ubah tempahan pending sebelum keputusan Admin, semakan pertindihan di server (PRD v2.24).
- [ ] Lupa kata laluan: emel reset diterima dan pautan sekali guna berfungsi (PRD v2.23).
- [ ] Kalendar Week default, boleh tukar Day dan Month.
- [ ] Toggle BM/EN dan Dark Mode berfungsi pada semua halaman utama.
- [ ] Laporan, CSV dan PDF boleh dieksport, nombor betul, Booking Conflict Rate dikira sebenar, hanya Admin boleh akses.
- [ ] Tiada kata laluan atau akaun demo hardcode dalam kod.

Jika satu gagal, jangan kata siap.

## 10. Contoh Prompt Yang Baik Dari Pemilik

Pemilik akan bagi prompt ikut fasa. Contoh yang kau patut ikut:

> Ikut PRD.md 100%. Bina Fasa 2 sahaja: Resources + Availability + Booking + Calendar. Jangan tambah feature luar PRD. Senaraikan fail yang diubah dan cara uji.

Jika pemilik bagi prompt yang suruh buat semua sekali, pecahkan sendiri kepada fasa dan minta pengesahan untuk mulakan Fasa 0 dahulu.

## 11. Apa Yang Perlu Ada Dalam Setiap Jawapan Kod

- Fail yang diubah atau dicipta, dengan laluan penuh
- Ringkasan logik dalam point ringkas
- Apa yang belum siap atau perlu keputusan pemilik
- Cara uji manual dalam 3 langkah

Jangan hantar kod tanpa penjelasan fail dan cara uji.

## 12. Skill Tambahan Yang Wajib Diguna - ui-ux-pro-max

Pemilik projek sudah install skill ini di ~/.claude/skills/ui-ux-pro-max.

Peraturan guna skill ini:

- Guna skill ini HANYA untuk kerja UI: Calendar, Borang Tempahan, My Bookings, Resources, Approvals, Dashboard, Reports, Notifications, Profile, Login.
- JANGAN guna skill ini untuk ubah logik: Auth, RLS, conflict check, approval workflow, waiting list, laporan kiraan, database. Logik ikut PRD, DATABASE dan API_CONTRACT sahaja.
- Skill ini tidak boleh lawan PRD dan DESIGN_SYSTEM. Jika skill cadang warna baru, animasi berat, gradient, glassmorphism atau layout lain, tolak dan ikut DESIGN_SYSTEM.md. Pengecualian: sidebar desktop ikut DESIGN_SYSTEM.md Seksyen 18 (Sidebar Glass V10) dan halaman Dashboard ikut Seksyen 19 (Dashboard Glass), kedua-dua diluluskan pemilik 28 Dis 2026.
- Warna status mesti ikut DESIGN_SYSTEM.md Section 6. Jangan tukar warna pending, approved atau rejected ikut citarasa skill.
- Kekal simple dan laju. Kalendar Week mesti load kurang 2 saat. Jangan tambah 3D, jangan tambah ilustrasi stok. Animasi hanya ikut DESIGN_SYSTEM.md Seksyen 17 (GSAP, Motion dan Lenis, diluluskan pemilik 16 Dis 2026). Jangan tambah pustaka animasi lain.
- Semua string UI tetap dari ms.json dan en.json. Skill tidak boleh hardcode string English dalam komponen.
- Bila buat UI baru, nyatakan dalam jawapan: skill ui-ux-pro-max digunakan untuk bahagian mana, dan apa yang ditolak dari cadangan skill sebab langgar DESIGN_SYSTEM.

Cara panggil skill: bila pemilik kata guna ui-ux-pro-max, atau bila tugas adalah reka UI, aktifkan skill ui-ux-pro-max dahulu, baca arahannya, kemudian gabungkan dengan DESIGN_SYSTEM.md dan PRD.md sebelum tulis kod.

## 13. Skill Anti AI Slop - Mesti Aktif Setiap Kali

Projek ini ada 4 lagi skill dalam folder .agents/skills. Semua ini mesti aktif bersama ui-ux-pro-max untuk elak hasil nampak macam AI generik.

### 13.1 Senarai Skill

- **anti-ai-slop**: Elak ayat dan corak AI generik. Contoh yang dilarang: ayat Delve, Revolutionize, Elevate, Unlock the power, gradient ungu biru merata, hero dengan 3 kad feature yang sama, emoji merata, lorem ipsum. UI mesti nampak macam sistem kerajaan sebenar, bukan landing page startup.
- **shadcn**: Guna komponen shadcn/ui yang betul. Jangan cipta Button atau Card sendiri bila shadcn sudah ada. Jangan ubah API shadcn. Jangan campur Tailwind rawak dengan shadcn.
- **taste-skill**: Semak rasa dan citarasa akhir. Jika UI nampak terlalu crowded, terlalu banyak warna, atau terlalu banyak shadow, ringkaskan. Utamakan jelas dan kemas ikut DESIGN_SYSTEM.md.
- **antislop** (dan antislop-code, antislop-ui, antislop-copywriting, antislop-human, antislop-layoutmobile, antislop-pixel): sumber github.com/miqdadbadjuber/anti-slop. Guna untuk audit UI, teks dan komen kod, dan jalankan Delivery Gate sebelum kata siap. Laporan audit disimpan dalam anti-slop/. Turutan AGENTS kekal: PRD dan DESIGN_SYSTEM menang atas skill ini.
- **mattpoc**: Semak kualiti kod TypeScript dan React. Guna TypeScript strict, elak any, elak prop drilling yang tidak perlu, namakan pembolehubah dengan jelas. Jika kod nampak macam contoh tutorial, tulis semula ikut standard projek ini.

### 13.2 Turutan Guna Skill

Bila buat UI, ikut turutan ini, jangan langkau:

1. Baca PRD.md dan DESIGN_SYSTEM.md dulu. Ini peraturan tertinggi.
2. Aktifkan ui-ux-pro-max untuk struktur dan layout halaman.
3. Aktifkan shadcn untuk pilih komponen yang betul.
4. Aktifkan anti-ai-slop untuk buang ayat dan corak generik.
5. Aktifkan taste-skill untuk semak akhir: adakah UI ini kemas, jelas dan nampak profesional untuk RAC.
6. Aktifkan mattpoc untuk semak kod TypeScript bersih atau tidak.

Jika ada percanggahan, turutan menang: PRD menang atas DESIGN_SYSTEM, DESIGN_SYSTEM menang atas semua skill, anti-ai-slop menang atas ui-ux-pro-max untuk isu gaya generik.

### 13.3 Lokasi Skill

Skill dalam projek ini duduk di .agents/skills, bukan hanya di ~/.claude/skills. Ini supaya bila projek dibuka di komputer lain atau dihantar untuk FYP, skill ikut sekali.

Struktur yang betul:

```
racsystem/
  .agents/skills/
    anti-ai-slop/
    mattpoc/
    shadcn/
    taste-skill/
    ui-ux-pro-max/
  PRD.md
  ARCHITECTURE.md
  DATABASE.md
  API_CONTRACT.md
  DESIGN_SYSTEM.md
  AGENTS.md
```

Jika ui-ux-pro-max masih hanya dalam ~/.claude/skills, salin juga ke .agents/skills/ui-ux-pro-max supaya Antigravity nampak dia.

### 13.4 Apa Yang Dikira AI Slop Dalam Projek Ini

Tolak terus jika Claude hasilkan:

- Hero besar dengan tajuk Revolutionize Your Booking
- Gradient ungu ke biru untuk semua butang dan latar
- 3 kad feature dengan ikon emoji dan ayat yang sama bunyi
- Ayat seperti Delve, In todays fast-paced world, Unlock, Supercharge
- Terlalu banyak shadow, border radius besar merata, animasi melompat (sidebar Seksyen 18 dan Dashboard Seksyen 19 DESIGN_SYSTEM dikecualikan)
- Teks placeholder Lorem ipsum
- Warna status yang tidak ikut DESIGN_SYSTEM.md

Ganti dengan UI sistem sebenar: tajuk jelas, jadual jelas, butang jelas, warna status ikut DESIGN_SYSTEM.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
