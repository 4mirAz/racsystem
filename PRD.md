# PRD - Shared Resource Reservation System for RAC
## Railway Assets Corporation (RAC)

Nama Projek: Shared Resource Reservation System for RAC
Versi PRD: 2.33 - Untuk Antigravity / Claude (menggantikan versi 1.0 hingga 2.32)
Bahasa PRD: Bahasa Melayu (UI dwibahasa BM / EN)
Tech Stack Tetap: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui + Supabase + Vercel (Free Tier)
Kaedah: RAD - Prototype, Uji, Baiki, Ulang

Arahan untuk AI Agent: Ikut fail ini 100%. Jangan tambah feature luar dari PRD ini. Kalau ada yang bercanggah, PRD ini yang menang. Rujuk ARCHITECTURE.md, DATABASE.md, API_CONTRACT.md, DESIGN_SYSTEM.md, AGENTS.md.

Perubahan besar daripada PRD v1.0: (1) tiada daftar akaun dan tiada kelulusan akaun, pengguna log masuk dengan emel RAC sedia ada (SSO); (2) hanya 2 peranan, Staff dan Admin (IT Admin dibuang); (3) tiada modul Urus Pengguna; (4) notifikasi dalam sistem sahaja (tiada emel); (5) pemulangan peralatan disahkan oleh Admin sahaja; (6) tiada ciri hantar semula bahagian yang ditolak.

Perubahan v2.1 (7 Disember 2026, disahkan pemilik projek): status partially_approved dibuang. Penolakan satu bahagian tidak lagi menolak seluruh tempahan; bahagian yang diluluskan kekal. Status keseluruhan hanya pending, approved atau rejected (lihat BR7, FR9.6, FR9.7).

Perubahan v2.2 (7 Disember 2026, disahkan pemilik projek): Dashboard Staff dibuang, Kalendar jadi halaman utama Staff. Tempahan bilik dibuat dari halaman bilik dengan pemilih slot masa, dan peralatan IT ditambah sebagai add-on. Tempahan peralatan sahaja guna borang berasingan tanpa pilihan bilik (lihat FR3.1, FR4.5, FR11.1).

Perubahan v2.3 (7 Disember 2026, disahkan pemilik projek): tempahan bilik untuk beberapa tarikh dalam satu permohonan (FR3.8). Setiap tarikh jadi satu tempahan biasa. Corak berulang automatik (mingguan, bulanan) kekal luar skop. Dilanjutkan ke borang peralatan sahaja pada hari yang sama atas permintaan pemilik.

Perubahan v2.4 (7 Disember 2026, disahkan pemilik projek): kalendar default Semua bilik, bukan bilik pertama. Klik slot kosong pilih bilik yang kosong atau peralatan sahaja (lihat FR6.1, FR6.3).

Perubahan v2.5 (7 Disember 2026, disahkan pemilik projek): katalog bilik boleh ditapis ikut kapasiti minimum (FR4.5). Equipment yang belum dipulangkan selepas tempahan tamat kekal dikira dipinjam sehingga Admin Confirm Return (BR5).

Perubahan v2.6 (7 Disember 2026, disahkan pemilik projek): halaman utama Admin ialah Laporan. Dashboard Admin digabungkan ke dalam Laporan dan /dashboard dibuang. Katalog /resources untuk Staff sahaja; Admin guna Urus Sumber yang kini tunjuk status semasa (lihat FR1.5, FR4.5, FR8, FR11.2).

Perubahan v2.7 (7 Disember 2026, disahkan pemilik projek): log aktiviti tidak lagi dipaparkan kepada Admin; ia direkod sahaja untuk kiraan laporan dan jejak audit dalam database (FR9.8). Laporan tunjuk 5 tempahan terbaru; senarai penuh melalui Export CSV (FR10.3).

Perubahan v2.8 (7 Disember 2026, disahkan pemilik projek): tempahan bilik ada medan pilihan Makan/Minum disediakan oleh (FR3.9). Katalog bilik boleh ditapis ikut kemudahan (FR4.5).

Perubahan v2.9 (8 Disember 2026, disahkan pemilik projek): laporan boleh ditapis ikut satu bulan, 6 bulan atau satu tahun (FR10.1).

Perubahan v2.10 (8 Disember 2026, disahkan pemilik projek): tiga tab /admin/approvals digabung jadi satu senarai Perlu Tindakan dengan penapis jenis. Fungsi FR9.1 hingga FR9.3 dan BR9 tidak berubah.

Perubahan v2.11 (8 Disember 2026, disahkan pemilik projek): platform SSO ialah Google Workspace (emel @rac.gov.my), melalui Supabase Auth provider Google (FR1.2). Semasa pembangunan sahaja, mod pratonton dengan profil contoh kekal bila Supabase belum dipasang. Ia tidak aktif dalam production dan tidak aktif bila Supabase dipasang. Mod ini dibuang sepenuhnya dalam Fasa 6 sebelum semakan Definition of Done.

Perubahan v2.12 (8 Disember 2026, disahkan pemilik projek): pemilik projek tiada emel @rac.gov.my untuk ujian. Pengecualian sementara untuk BR1 dan DATABASE.md Section 14, development sahaja:
- Skrip scripts/dev/test-accounts.mjs cipta 3 akaun ujian @rac.gov.my (2 Staff, 1 Admin) dan tempahan dummy dalam Supabase.
- Log masuk akaun ujian guna pautan sekali guna yang dijana oleh skrip dengan service role key. Tiada kata laluan.
- /auth/callback terima pautan ini bila NODE_ENV bukan production sahaja. Semakan @rac.gov.my dan profil kekal sama.
- Dalam Fasa 6, jalankan npm run dev:accounts reset, padam skrip, dan buang laluan token_hash dari /auth/callback.

Perubahan v2.13 (8 Disember 2026, disahkan pemilik projek): pengecualian demo untuk FR1.1, dalam mod pratonton sahaja (tiada Supabase, bukan production):
- /login tunjuk borang emel menggantikan butang SSO. Taip emel @rac.gov.my untuk terus masuk tanpa pengesahan.
- Emel akaun demo masuk sebagai profil demo itu. Emel @rac.gov.my lain masuk sebagai Staff baharu.
- Emel bukan @rac.gov.my ditolak.
- Tidak selamat untuk kegunaan sebenar, kerana sesiapa boleh taip emel orang lain. Bila Supabase dipasang atau dalam production, hanya butang SSO dipaparkan.
- Dibuang dalam Fasa 6 bersama mod pratonton.

Perubahan v2.14 (8 Disember 2026, disahkan pemilik projek): dalam mod demo, semua tindakan disimpan dalam memori server dan dikongsi antara akaun demo. Contohnya, tempahan Staff terus muncul di Kelulusan Admin. Peraturan PRD (BR2 hingga BR10, BR7 dan notifikasi dalam sistem) dijalankan sama seperti sistem sebenar. Data hilang bila server ditutup, dan Supabase kekal sumber data sebenar mulai Fasa 2. Dibuang dalam Fasa 6.

Perubahan v2.15 (8 Disember 2026, disahkan pemilik projek): mod pratonton, login demo (v2.13) dan stor memori demo (v2.14) dibuang. Sistem hanya berjalan dengan Supabase dan login SSO Google Workspace. Skrip akaun ujian dev (v2.12) dikekalkan untuk ujian tanpa akaun @rac.gov.my sebenar, dan tidak menjadi sebahagian aplikasi.

Perubahan v2.16 (8 Disember 2026, disahkan pemilik projek): SSO Google Workspace dibuang. Log masuk guna emel @rac.gov.my dan kata laluan melalui Supabase Auth (FR1.1, FR1.2). Tiada halaman daftar: akaun dicipta oleh Admin di Supabase Dashboard dan pendaftaran awam dimatikan. Tiada tukar kata laluan dan tiada lupa kata laluan dalam sistem; Admin set semula kata laluan di Supabase Dashboard. Kata laluan disimpan dan di-hash oleh Supabase Auth, bukan oleh sistem. Keputusan v2.11 (Google Workspace) diganti.

Perubahan v2.17 (8 Disember 2026, disahkan pemilik projek): /login ada pautan "Lupa kata laluan?" ke halaman /forgot-password. Halaman itu hanya beri arahan untuk hubungi pentadbir sistem, yang set semula kata laluan di Supabase Dashboard. Tiada emel dihantar dan tiada reset kata laluan sendiri (FR1.1).

Perubahan v2.18 (8 Disember 2026, disahkan pemilik projek): untuk demo, /login boleh papar senarai akaun demo (1 Admin, 2 Staff). Klik akaun isi emel dan kata laluan. Senarai dibaca dari pemboleh ubah persekitaran DEMO_ACCOUNTS (.env.local dan Vercel), bukan dari kod, dan tidak dipapar bila pemboleh ubah itu kosong. Akaun dicipta oleh `npm run dev:accounts create` dengan kata laluan rawak. Selepas demo: kosongkan DEMO_ACCOUNTS di Vercel dan jalankan `npm run dev:accounts reset`. Risiko diterima pemilik: sesiapa yang buka laman semasa DEMO_ACCOUNTS diisi boleh log masuk sebagai Admin. Pautan sekali guna (v2.12) dan /auth/callback dibuang; skrip kini cipta akaun dengan kata laluan.

Perubahan v2.19 (14 Disember 2026, disahkan pemilik projek): pendaftaran sendiri ditambah. Halaman /register membenarkan kakitangan RAC daftar akaun dengan nama penuh, emel @rac.gov.my, bahagian / unit (pilihan) dan kata laluan (minimum 8 aksara). Tiada pengesahan emel dan tiada kelulusan akaun: akaun terus aktif, profil dicipta dengan peranan staff oleh trigger handle_new_user, dan pengguna terus log masuk. Pendaftaran awam (Allow new users to sign up) dihidupkan dan Confirm email dimatikan di Supabase. Peranan Admin kekal ditetapkan dalam database. Lupa kata laluan kekal seperti v2.17 (FR1.1, FR1.2, FR1.8). Menggantikan bahagian "Tiada halaman daftar" dalam v2.16.

Perubahan v2.20 (14 Disember 2026, disahkan pemilik projek): modul Urus Pengguna untuk Admin di /admin/users (FR13). Admin boleh nyahaktif akaun kakitangan yang sudah berhenti (sebab wajib) dan aktifkan semula. Akaun tidak aktif tidak boleh log masuk, menempah atau masuk waiting list (disemak juga di database). Semasa nyahaktif, tempahan akan datang yang belum bermula dibatalkan dan slot dibuka kepada waiting list. Admin boleh lihat sejarah tempahan dan log aktiviti setiap pengguna. Tiada padam akaun dari UI, tiada ubah peranan dari UI, dan tiada status pending atau suspended. Menggantikan larangan "Tiada /admin/users" dalam v2.0.

Perubahan v2.21 (14 Disember 2026, disahkan pemilik projek): menu "Reports / Laporan" dinamakan "Dashboard" (menu dan tajuk halaman; laluan /reports kekal). Export Report (PDF) ditambah selain CSV (FR10.5): butang buka dialog cetak pelayar (Simpan sebagai PDF) dengan susun atur cetakan khas. Tiada library PDF di server. Menggantikan "Hanya CSV, tiada PDF" dalam FR10.3.

Perubahan v2.24 (23 Disember 2026, disahkan pemilik projek): Staff boleh ubah tempahan sendiri sebelum Admin membuat keputusan (FR3.10). Butang Ubah Tempahan dipapar di butiran tempahan dan di My Bookings bila tempahan Pending, semua bahagian kelulusan masih Pending, belum bermula dan tiada permohonan batal. Semua butiran boleh diubah: tajuk, tujuan, makan/minum, tarikh, masa, bilik dan equipment. Semakan sama seperti tempahan baharu (BR2 hingga BR6, waktu 08:00 hingga 17:00), dan tempahan itu sendiri tidak dikira sebagai pertindihan. Edit terpakai pada satu tempahan sahaja, termasuk tempahan dari kumpulan beberapa tarikh. Notifikasi jenis ke-7 booking_updated dihantar kepada semua Admin (dalam sistem dan emel). Slot lama yang dilepaskan ditawarkan kepada waiting list. Tempahan yang sudah diputuskan (sebahagian atau penuh) tidak boleh diubah; hantar semula bahagian yang ditolak kekal di luar skop. Menggantikan "Enam jenis sahaja" dalam FR7.2.

Perubahan v2.25 (23 Disember 2026, disahkan pemilik projek): tiga aktor. Peranan Admin dipecahkan kepada Admin Bilik (room_admin, Bahagian Pentadbiran, urus bilik mesyuarat) dan Admin IT (it_admin, Unit IT, urus peralatan IT). Kedua-dua Admin guna halaman yang sama; setiap halaman hanya papar dan benarkan tindakan bagi bahagian sendiri. Admin Bilik lulus / tolak bahagian bilik dan urus bilik. Admin IT lulus / tolak bahagian equipment, sahkan pemulangan (Confirm Return), urus equipment dan urus pengguna (/admin/users). Permohonan batal dan batal oleh Admin: tempahan yang ada bilik oleh Admin Bilik, yang ada equipment oleh Admin IT (tempahan campur oleh mana-mana satu). Notifikasi booking_submitted, booking_updated dan cancel_request dihantar kepada Admin bahagian berkaitan sahaja. Kedua-dua Admin nampak kalendar penuh, Dashboard dan semua laporan (digabung). Peranan kekal ditetapkan dalam database; akaun Admin sedia ada menjadi Admin Bilik. Semakan peranan dibuat di halaman, Server Action, fungsi database dan RLS. Menggantikan "Hanya dua peranan" dalam Section 4 dan "Peranan IT Admin" dalam Luar Skop.

Perubahan v2.27 (28 Disember 2026, disahkan pemilik projek berdasarkan jawapan temu bual stakeholder PQ1 hingga PQ30): (1) Laporan (FR10.2, FR10.3, FR10.5, PQ10 dan PQ25): ditambah tiga jadual, setiap satu dengan Export CSV sendiri (boleh dibuka dalam Excel), selain penunjuk sedia ada: Penggunaan Sumber (setiap bilik dan peralatan, termasuk yang tidak digunakan: bilangan tempahan, jam ditempah, unit dipinjam, bilangan penyelenggaraan), Rekod Pinjaman & Pemulangan (peralatan dalam tempahan diluluskan: peminjam, telefon, tarikh pinjam, patut dipulangkan, dipulangkan pada, status Belum dipulangkan / Lewat / Dipulangkan / Dipulangkan lewat, disahkan oleh) dan Kekerapan Penyelenggaraan (dari jadual FR8.6). Jadual sama dimasukkan dalam PDF. Format kekal CSV, tiada fail .xlsx. Laporan kekal untuk Admin sahaja. (2) Jawatan dan telefon (FR2.1, PQ11 dan PQ14): medan jawatan ditambah pada /register dan Profil; jawatan dan nombor telefon wajib. Staff tanpa telefon tidak boleh menempah (disemak di server, RAC_PHONE_REQUIRED) dan halaman tempahan memaparkan pautan ke Profil. Admin nampak telefon dan jawatan peminta dalam butiran tempahan dan Kelulusan. (3) Beberapa tarikh (FR3.8, PQ17): tarikh yang bertindih dilangkau dan dipaparkan kepada Staff, tarikh lain tetap ditempah. Jika semua tarikh bertindih, tiada tempahan dicipta. Setiap tarikh yang dilangkau direkod sebagai booking_conflict. (4) Pembatalan (BR9, FR3.6, PQ19): had batal terus ditukar daripada 2 jam kepada 24 jam (1 hari) sebelum mula; kurang 24 jam perlu mohon dengan sebab dan Admin sahkan. Tidak berubah atas keputusan pemilik: daftar sendiri tanpa kelulusan akaun (PQ14, v2.19) dan Staff hanya nampak Reserved untuk tempahan orang lain (PQ21).

Perubahan v2.28 (28 Disember 2026, disahkan pemilik projek): susun atur baharu bahagian Hari Ini di Dashboard Admin (FR11.2), tanpa ubah data, peranan atau aliran kelulusan. Salam ringkas dengan tarikh dan peranan; empat penunjuk (Menunggu Kelulusan bahagian sendiri, Tempahan Hari Ini, penunjuk ketiga ikut peranan: Bilik Kosong Sekarang untuk Admin Bilik dan Peralatan Sedang Dipinjam untuk Admin IT, Waiting List Aktif); senarai tempahan hari ini; lima kelulusan menunggu paling lama; papan status bilik (kosong, sedang digunakan, penyelenggaraan, tempahan seterusnya hari ini) untuk Admin Bilik atau status peralatan (unit tersedia, belum dipulangkan) untuk Admin IT, bersama bilangan resource dalam penyelenggaraan. Log aktiviti kekal tidak dipaparkan (v2.7). Gaya kaca terkawal pada halaman Dashboard sahaja (DESIGN_SYSTEM Seksyen 19). Staff kekal tanpa dashboard (FR11.1).

Perubahan v2.29 (28 Disember 2026, disahkan pemilik projek): Dashboard Admin diringkaskan (FR11.2). Kad salam dan butang pendua dibuang; salam dengan nama dipapar di bawah tajuk. Papan jubin setiap bilik atau peralatan diganti dengan graf donut status semasa: bilik Kosong, Sedang digunakan dan Penyelenggaraan (Admin Bilik), atau unit peralatan Tersedia, Dipinjam, Lewat dipulangkan dan Penyelenggaraan (Admin IT), dengan legenda bertulis. Penunjuk, senarai tempahan hari ini, lima kelulusan menunggu dan semua laporan FR10 kekal.

Perubahan v2.30 (28 Disember 2026, disahkan pemilik projek): nama kemudahan bilik dan nama serta spesifikasi peralatan dalam data dipapar dalam English supaya tidak bercampur bahasa: Kamera jadi Camera, Lampu / Lighting Kit jadi Lighting Kit; kemudahan Sidang video, Sistem PA, Pentas dan Projektor siling jadi Video conferencing, PA system, Stage dan Ceiling projector; lokasi bilik Aras 1 hingga 4 jadi Level 1 hingga 4. Katalog Resources memaparkan tiga kad sebaris pada skrin lebar. Tiada perubahan skema, aliran atau peranan.

Perubahan v2.31 (29 Disember 2026, disahkan pemilik projek): nama bilik dalam data dipapar dalam English: Bilik Mesyuarat 1 hingga 10 jadi Meeting Room 1 hingga 10, dan Dewan jadi Hall. Kod bilik BM-01 hingga BM-10 kekal. Tiada perubahan skema, aliran atau peranan.

Perubahan v2.32 (29 Disember 2026, disahkan pemilik projek): tiga carta ditambah di Dashboard Admin (FR10.2), dikira dari data sedia ada tanpa perubahan skema: (1) Monthly Reservation Trend dipecah ikut status tempahan (bar bertindan); (2) Waktu Sibuk: heatmap Isnin hingga Jumaat × 08:00 hingga 17:00, bilangan tempahan aktif (bukan dibatalkan atau ditolak) yang meliputi setiap jam dalam tempoh dipilih; (3) Trend Kelulusan dan Konflik: purata masa kelulusan dan Booking Conflict Rate setiap bulan, cara kiraan sama dengan penunjuk. Semua carta ikut tapisan tempoh dan sumber; kadar konflik kekal semua sumber. Carta hanya di skrin; PDF kekal jadual (FR10.5).

Perubahan v2.33 (2 Januari 2027, disahkan pemilik projek): (1) Akaun demo *.demo@rac.gov.my (Admin Bilik, Admin IT, 2 Staff) kekal di production dan boleh log masuk dengan menaip emel dan kata laluan; akaun demo tidak dipadam selepas demo. (2) Senarai akaun demo di /login (v2.18) hanya dipapar semasa development (`npm run dev`), tidak sekali-kali di build production walaupun DEMO_ACCOUNTS diisi; kata laluan tidak dihantar ke pelayar di production. (3) Pendaftaran kekal untuk @rac.gov.my sahaja (BR1). (4) Emel: EMAIL_TEST_INBOX hanya menerima emel untuk penerima *.demo@rac.gov.my; pengguna lain terima emel di alamat sebenar. Jika EMAIL_TEST_INBOX kosong, emel kepada akaun demo tidak dihantar. Pautan dalam emel guna NEXT_PUBLIC_SITE_URL. (5) Tempahan yang tamat masanya tanpa keputusan Admin ditolak automatik. (6) Resource yang ada tempahan akan datang tidak boleh dipadam atau ditukar kepada inactive. (7) Tempahan sendiri dalam kalendar ada warna latar yang berbeza. Menggantikan langkah "jalankan `npm run dev:accounts reset`" dan "kosongkan DEMO_ACCOUNTS" dalam v2.18, dan "semua emel dihala ke peti ujian" dalam v2.23.

Perubahan v2.26 (26 Disember 2026, disahkan pemilik projek): modul Penyelenggaraan untuk Admin (FR8.6). Admin Bilik jadualkan penyelenggaraan bilik, Admin IT jadualkan penyelenggaraan peralatan (seluruh jenis, semua unit) di /admin/maintenance dengan medan sumber, tarikh dan masa mula, tarikh dan masa tamat serta sebab. Tempoh penyelenggaraan menyekat tempahan baharu di server dan dipapar sebagai blok Penyelenggaraan dalam kalendar. Tempahan aktif yang bertindih dibatalkan automatik bila jadual disimpan, dan Staff berkenaan menerima notifikasi booking_cancelled (dalam sistem dan emel). Status sumber bertukar kepada maintenance bila tempoh bermula dan kembali active bila tempoh tamat (disemak oleh run_maintenance). Admin boleh batal jadual yang belum bermula atau tamatkan awal tempoh yang sedang berjalan; tempahan yang telah dibatalkan tidak dipulihkan. Sejarah jadual disimpan dan setiap tindakan direkod dalam log aktiviti. Tiada jenis notifikasi baharu; tiada kos atau vendor (bayaran kekal luar skop).

Perubahan v2.23 (23 Disember 2026, disahkan pemilik projek berdasarkan maklum balas F2 dan F3 iterasi pertama Chapter 4): (1) Reset kata laluan sendiri melalui emel (FR1.9). /forgot-password ada borang emel @rac.gov.my. Server hantar emel berisi pautan reset sekali guna yang luput dalam 1 jam; pautan buka /reset-password untuk tetapkan kata laluan baharu (8 hingga 72 aksara). Mesej sama dipapar sama ada akaun wujud atau tidak, akaun tidak aktif tidak dihantar emel, dan permintaan dihadkan sekali seminit bagi setiap akaun. Tiada tukar kata laluan dari halaman Profil. (2) Notifikasi emel (FR7.1): setiap satu daripada 6 jenis notifikasi dalam sistem juga dihantar ke emel penerima dalam bahasa pilihannya, dengan pautan ke halaman berkaitan. Notifikasi dalam sistem kekal sumber utama; emel hanya salinan. Emel dihantar oleh server melalui Gmail SMTP (App Password dalam .env.local dan Vercel, bukan dalam kod). Untuk ujian dan demo, pemboleh ubah EMAIL_TEST_INBOX hala semua emel ke satu peti ujian kerana akaun demo bukan peti emel sebenar. WhatsApp dan SMS kekal di luar skop. Menggantikan "tiada emel reset dan tiada reset sendiri" (v2.17, FR1.1) dan "Notifikasi dalam sistem sahaja, tiada emel" (FR7.1).

Perubahan v2.22 (16 Disember 2026, disahkan pemilik projek): waktu kalendar dan tempahan dihadkan kepada 08:00 hingga 17:00 (waktu pejabat). Grid Day / Week, pemilih slot bilik dan borang equipment hanya tawar masa dalam julat ini. Server tolak tempahan yang mula sebelum 08:00 atau tamat selepas 17:00. Menggantikan 07:00 hingga 21:00 dalam FR6.1.

## 1. Latar Belakang dan Masalah

RAC sekarang tempah resource secara manual:
- Staff WhatsApp admin officer atau text kawan untuk tanya bilik kosong ke tak, atau jalan pergi tengok bilik.
- Pernah berlaku double-booking Bilik Mesyuarat A sebab seorang book ikut text, seorang lagi tulis dalam logbook fizikal.
- Kalau aktiviti perlukan bilik + projector, kena contact Admin untuk bilik, lepas tu pergi kaunter IT isi borang lain untuk projector. Kalau jadual berubah, kena maklum dua-dua pihak manual.
- Rekod dalam logbook kertas, kadang hilang, susah nak trace siapa pinjam laptop apa dan bila patut pulang.
- Management nak laporan penggunaan untuk buat keputusan beli equipment baru, tapi data atas kertas tiada nombor yang boleh dipercayai.

Temubual dengan Wan Norfaktiah Binti Abdullah, IT Executive RAC, sahkan masalah di atas. Ibu pejabat RAC terletak di Kuala Lumpur.

## 2. Objektif

1. Bina sistem web berpusat untuk tempah bilik mesyuarat dan peralatan IT, dengan paparan availability dan conflict detection.
2. Automatikkan lifecycle tempahan: hantar, lulus, batal, pulang, dengan role-based access, approval workflow dan notifikasi dalam sistem.
3. Nilai keberkesanan melalui ujian pengguna (SUS, masa nak book, kadar double-booking, masa approval).

## 3. Skop

### Dalam Skop (MVP)
- Log masuk dengan emel RAC (@rac.gov.my) dan kata laluan. Staff daftar akaun sendiri di /register dengan emel @rac.gov.my (v2.19).
- Tempah 10 Bilik Mesyuarat + Peralatan IT (Projector, Laptop, Camera, Green Screen, Lighting Kit)
- Satu tempahan boleh campur 1 bilik + banyak equipment dalam satu borang
- Kalendar Week (default) / Day / Month. Staff nampak slot orang lain sebagai Reserved sahaja.
- Admin lulus / tolak bahagian bilik dan bahagian equipment secara berasingan
- Waiting list (FIFO) + notifikasi bila slot kosong
- Cancel, Mohon Batal (kurang 24 jam, v2.27), Pemulangan equipment (disahkan Admin), Laporan asas + export CSV dan PDF (v2.21)
- Notifikasi dalam sistem, dengan salinan ke emel penerima (v2.23)
- Reset kata laluan sendiri melalui emel (v2.23)
- Dwibahasa BM / EN dengan toggle, Dark Mode
- Ringkasan hari ini dalam Laporan (Admin), carian dan tapis tempahan, gambar sumber (pilihan), log aktiviti untuk audit
- Urus Pengguna (Admin): nyahaktif kakitangan yang berhenti, aktif semula, sejarah tempahan dan log aktiviti setiap pengguna (v2.20)
- Responsive mobile + desktop

### Luar Skop (Jangan Buat)
- Kelulusan / pengaktifan akaun semasa daftar, pengesahan emel, padam akaun atau ubah peranan dari UI, tukar kata laluan dari halaman Profil
- Sebarang peranan selain Staff, Admin Bilik dan Admin IT (v2.25)
- Notifikasi WhatsApp, SMS
- Hantar semula bahagian yang ditolak (Staff buat tempahan baharu)
- Bayaran, denda, invoicing
- Integrasi Google Calendar, Outlook
- Recurring booking automatik, contohnya setiap Isnin atau setiap bulan (Phase 2). Pilihan beberapa tarikh secara manual dibenarkan (FR3.8).
- Booking untuk pihak luar RAC / public
- Chat dalam sistem, video call
- App iOS / Android native

## 4. Pengguna dan Peranan

Tiga peranan (v2.25). Admin Bilik dan Admin IT guna halaman yang sama, tetapi setiap halaman hanya papar bahagian masing-masing.

| Peranan | Siapa | Apa Boleh Buat |
| --- | --- | --- |
| Staff | Staff RAC dengan emel @rac.gov.my | Log masuk, edit profil, tengok kalendar (Reserved sahaja untuk tempahan orang lain), semak availability, buat tempahan, tengok tempahan sendiri, cancel / mohon batal ikut rule, waiting list (join / claim / leave), baca notifikasi, tukar bahasa dan tema |
| Admin Bilik (room_admin) | Pegawai Bahagian Pentadbiran yang ditetapkan | Edit profil, tengok kalendar dengan semua butiran, baca notifikasi bahagian bilik, lulus / tolak bahagian bilik, sahkan permohonan batal dan batalkan tempahan yang ada bilik, urus bilik, tengok Dashboard dan semua laporan, eksport CSV / PDF |
| Admin IT (it_admin) | Pegawai Unit IT yang ditetapkan | Edit profil, tengok kalendar dengan semua butiran, baca notifikasi bahagian equipment, lulus / tolak bahagian equipment, sahkan pemulangan equipment, sahkan permohonan batal dan batalkan tempahan yang ada equipment, urus equipment, urus pengguna (/admin/users), tengok Dashboard dan semua laporan, eksport CSV / PDF |

Peraturan penting:
- Profil dicipta automatik dengan peranan staff bila akaun didaftar (database trigger handle_new_user). Pendaftaran sendiri di /register (v2.19), tiada kelulusan akaun.
- Peranan Admin Bilik dan Admin IT ditetapkan oleh pentadbir sistem terus dalam database. Admin IT boleh nyahaktif dan aktifkan semula akaun di /admin/users (v2.20, v2.25), tetapi tidak boleh ubah peranan.
- Staff yang meninggalkan RAC hilang akses apabila akaun emel syarikat dinyahaktifkan.
- Staff TIDAK nampak butiran tempahan orang lain (nama, tajuk). Kalendar Staff tunjuk Reserved sahaja. Tempahan sendiri nampak penuh.
- Admin nampak semua butiran tempahan. Admin tidak buat tempahan dari kalendar.
- Hanya domain @rac.gov.my dibenarkan. Emel domain lain ditolak dan sesi ditamatkan.

## 5. Senarai Resource (Seed Data)

### 5.1 Bilik Mesyuarat - 10 Bilik

| ID | Nama | Kapasiti | Nota |
| --- | --- | --- | --- |
| BM-01 | Meeting Room 1 | 6 | Kecil |
| BM-02 | Meeting Room 2 | 8 | Kecil |
| BM-03 | Meeting Room 3 | 8 | Kecil |
| BM-04 | Meeting Room 4 | 10 | Sederhana |
| BM-05 | Meeting Room 5 | 10 | Sederhana |
| BM-06 | Meeting Room 6 | 12 | Sederhana |
| BM-07 | Meeting Room 7 | 12 | Sederhana |
| BM-08 | Meeting Room 8 | 20 | Besar |
| BM-09 | Meeting Room 9 | 30 | Besar |
| BM-10 | Meeting Room 10 / Hall | 50 | Dewan |

Setiap bilik ada: nama, kapasiti, lokasi / aras (Aras 1 hingga 4), kemudahan (contoh: whiteboard, TV), gambar (pilihan), status active / maintenance / damaged / inactive.

### 5.2 Peralatan IT

| Equipment | Kuantiti Awal | Unit |
| --- | --- | --- |
| Projector | 5 | unit |
| Laptop | 8 | unit |
| Camera | 3 | unit |
| Green Screen | 2 | unit |
| Lighting Kit | 4 | set |

Setiap equipment ada: nama, jumlah unit, spesifikasi, status active / maintenance / damaged / inactive, gambar (pilihan). Kuantiti tersedia dikira daripada jumlah unit tolak unit dalam tempahan aktif yang bertindih dan belum dipulangkan. Satu tempahan boleh minta 1 hingga baki unit tersedia bagi setiap equipment.

## 6. User Stories Utama

1. Sebagai Staff, saya nak daftar akaun sendiri dengan emel RAC saya dan terus log masuk, tanpa menunggu Admin.
2. Sebagai Staff, saya nak tengok kalendar minggu ni dan terus nampak slot mana kosong, supaya saya tak payah WhatsApp admin.
3. Sebagai Staff, saya nak buat satu tempahan untuk bilik + projector + laptop dalam satu borang, supaya saya tak payah isi dua borang.
4. Sebagai Staff, saya nak tahu status tempahan saya (menunggu, lulus sebahagian, diluluskan, ditolak dan sebab ditolak).
5. Sebagai Admin, saya nak lulus / tolak bahagian bilik dan bahagian equipment secara berasingan dalam satu skrin.
6. Sebagai Admin, saya nak sahkan equipment dah dipulangkan.
7. Sebagai Staff, kalau resource penuh, saya nak masuk waiting list dan dapat notifikasi bila ada slot kosong.
8. Sebagai Admin, saya nak tengok laporan: tempahan ikut bulan, resource paling kerap guna, masa approval purata, dan eksport CSV.

## 7. Functional Requirements

| UC | Nama Use Case | Pelakon |
| --- | --- | --- |
| UC01 | Login | Staff, Admin |
| UC02 | Manage Profile | Staff, Admin |
| UC03 | Manage Reservation | Staff |
| UC04 | Check Resource Availability | Staff (sistem) |
| UC05 | Manage Waiting List | Staff |
| UC06 | View Reservation Calendar | Staff, Admin |
| UC07 | View Notifications | Staff, Admin |
| UC08 | Manage Resources | Admin |
| UC09 | Process Reservation | Admin |
| UC10 | Generate Usage Report | Admin |
| UC11 | Manage Users (v2.20) | Admin |

### FR1 - Login (UC01)
- FR1.1 Halaman /login ada borang emel dan kata laluan, dan pautan "Daftar akaun" ke /register (v2.19). Pautan "Lupa kata laluan?" buka /forgot-password untuk reset kata laluan melalui emel (FR1.9, v2.23).
- FR1.2 Supabase Auth sahkan emel dan kata laluan. Akaun dicipta melalui /register (FR1.8) atau oleh pentadbir sistem di Supabase Dashboard (v2.19).
- FR1.3 Sistem semak emel berakhir @rac.gov.my. Jika tidak, tunjuk ralat dan tamatkan sesi.
- FR1.4 Pada log masuk pertama, trigger handle_new_user cipta profil dengan peranan staff.
- FR1.5 Redirect: Staff ke /calendar, Admin ke /reports.
- FR1.6 Sign Out dari menu pengguna tamatkan sesi. Semua laluan selain /login perlukan sesi. /admin/* dan /reports perlukan peranan admin.
- FR1.7 Peranan disimpan dalam table profiles, bukan dalam metadata Auth sahaja. RLS ikut peranan.
- FR1.9 (v2.23) Reset kata laluan: /forgot-password terima emel @rac.gov.my (Zod di server) dan papar mesej yang sama sama ada akaun wujud atau tidak. Jika akaun wujud dan aktif, server jana pautan pemulihan sekali guna (Supabase Auth, luput 1 jam) dan hantar melalui emel; had sekali seminit bagi setiap akaun. Pautan buka /auth/confirm yang sahkan token dan bawa ke /reset-password. Halaman itu minta kata laluan baharu dan sahkan (8 hingga 72 aksara). Selepas berjaya, sesi ditamatkan dan pengguna log masuk semula di /login dengan mesej berjaya. Pautan luput atau tidak sah papar ralat dengan pautan minta semula.
- FR1.8 (v2.19) Halaman /register: nama penuh (2 hingga 100 aksara), emel @rac.gov.my, bahagian / unit (pilihan), kata laluan (8 hingga 72 aksara) dan sahkan kata laluan. Semakan Zod di server; emel bukan @rac.gov.my ditolak sebelum hubungi Supabase. Emel yang sudah didaftar ditolak dengan mesej jelas. Selepas berjaya, profil Staff dicipta oleh handle_new_user dan pengguna terus dibawa ke /calendar. Tiada emel pengesahan dan tiada kelulusan akaun.

### FR2 - Manage Profile (UC02)
- FR2.1 Profil: nama penuh (min. 2 aksara), emel (baca sahaja), jawatan (wajib, v2.27), jabatan, telefon (wajib sebelum menempah, v2.27), bahasa pilihan (BM/EN), tema (Light/Dark). Peranan dipaparkan (baca sahaja).
- FR2.2 Bahasa dan tema bertukar serta-merta apabila ditukar dan disimpan dalam profil.

### FR3 - Manage Reservation (UC03)
- FR3.1 Dua aliran tempahan (BR3 kekal: paling banyak 1 bilik, sekurang-kurangnya 1 resource):
  - Tempah bilik (/bookings/new/room/[id]): pilih tarikh, kemudian pilih slot masa 30 minit yang kosong (klik slot mula, kemudian slot tamat). Slot yang sudah ditempah dan masa lepas tidak boleh dipilih; klik slot penuh tunjuk pilihan Join Waiting List. Peralatan IT ditambah sebagai add-on (pilihan) melalui dialog dengan carian dan stepper kuantiti. Tajuk wajib, Tujuan pilihan.
  - Tempah peralatan sahaja (/bookings/new/equipment): Tajuk, Tujuan, Tarikh, Masa Mula, Masa Tamat (langkah 30 minit) dan sekurang-kurangnya 1 peralatan dengan kuantiti. Tiada pilihan bilik.
- FR3.2 Validasi mengikut urutan: tajuk, tarikh tidak lepas, tempoh 30 minit hingga 8 jam, sekurang-kurangnya 1 resource, availability (UC04). Bilik berstatus bukan active dilumpuhkan.
- FR3.3 Selepas hantar: status pending, nombor rujukan RAC-YYYY-XXXX (contoh RAC-2026-0042). Satu bahagian kelulusan dicipta untuk bilik (jika ada) dan satu untuk equipment (jika ada). Admin dan peminta dapat notifikasi.
- FR3.4 My Bookings: jadual rujukan, tajuk, tarikh/masa, resource, status. Tab: All, Pending Approval, Approved, Rejected, Cancelled, Completed. Ada carian ikut rujukan, tajuk dan resource, dan tapis ikut tarikh dan jenis resource.
- FR3.5 Butiran tempahan: peminta, masa, tujuan, status keseluruhan, kad setiap bahagian (keputusan, sebab tolak, siapa dan bila membuat keputusan, status pemulangan setiap equipment).
- FR3.6 Cancel (BR9): lebih 24 jam sebelum mula (v2.27), Cancel Reservation terus jadi cancelled. Kurang 24 jam, butang jadi Request Cancellation (< 24 Hours) dengan sebab wajib, dan Admin sahkan. Admin boleh batalkan bila-bila masa. Hanya tempahan aktif (pending, approved) yang belum tamat boleh dibatalkan.
- FR3.7 Selepas pembatalan, sistem proses waiting list (UC05).
- FR3.8 Beberapa tarikh (halaman bilik dan borang peralatan sahaja): Staff boleh pilih sehingga 10 tarikh (jalur tarikh di halaman bilik, kalendar pilih banyak di borang peralatan) dengan slot masa yang sama. Satu Hantar cipta satu tempahan biasa bagi setiap tarikh, dengan nombor rujukan sendiri dan batch_id yang sama. Setiap tempahan ikut BR2 hingga BR10 secara berasingan (kelulusan, pembatalan, waiting list). Jika tarikh gagal semakan masa (BR2), tiada tempahan dicipta. Tarikh yang bertindih (BR4, BR5) dilangkau dan ditunjukkan selepas hantar, tarikh lain tetap ditempah; jika semua tarikh bertindih, tiada tempahan dicipta (v2.27). Di halaman bilik, slot yang sibuk pada sebahagian tarikh dipilih dipapar sebagai "Sibuk pada sebahagian tarikh" dan boleh dipilih; slot yang sibuk pada semua tarikh kekal Reserved.
- FR3.10 (v2.24) Ubah tempahan: Staff pemilik boleh ubah tempahan di /bookings/[id]/edit selagi status Pending, semua bahagian kelulusan Pending, belum bermula dan tiada permohonan batal. Semua medan tempahan boleh diubah (satu tarikh). Tempahan bilik boleh tukar bilik. Server (update_reservation) semak semula semua syarat dan pertindihan kecuali tempahan itu sendiri, cipta semula bahagian kelulusan ikut sumber baharu, rekod log aktiviti booking_updated (dengan nilai lama) dan maklumkan Admin. Admin tidak boleh ubah tempahan Staff.
- FR3.9 Makan/Minum (tempahan bilik sahaja, pilihan): Makan/Minum disediakan oleh salah satu: PO Unit Pentadbiran, PO Unit Kewangan, PO Unit Hartanah, PO Unit Pembangunan, Urus Setia Mesyuarat. Default Tiada. Dipapar dalam ringkasan, butiran tempahan dan kad kelulusan Admin. Server tolak nilai ini jika tempahan tiada bilik. Maklumat sahaja: tiada notifikasi kepada unit berkenaan (FR7.1).

### FR4 - Check Resource Availability (UC04)
- FR4.1 Dipanggil sebagai include semasa UC03. Bilik: konflik jika tempahan lain berstatus pending atau approved, dan bahagian bilik tempahan itu tidak ditolak, bertindih dengan [mula, tamat) (BR4).
- FR4.2 Equipment: kuantiti diminta mesti kurang atau sama dengan jumlah unit tolak unit dalam tempahan aktif bertindih (bahagian equipment tidak ditolak) yang belum dipulangkan (BR5).
- FR4.3 Resource mesti berstatus active (BR6).
- FR4.4 Jika konflik, tunjuk Schedule Conflict Detected! dengan sebab dan butang Join Waiting List. Equipment tunjuk baki unit.
- FR4.5 Katalog Resources: kad dengan nama, kapasiti / unit, lokasi, kemudahan, penunjuk free now / busy now atau x/y units, butang Book dan View Calendar. Book pada bilik buka halaman slot bilik itu (FR3.1); Book pada peralatan buka borang peralatan sahaja. Tapis jenis, carian nama, kapasiti minimum bilik (bilik terkecil yang muat dipapar dahulu) dan kemudahan bilik (bilik mesti ada semua kemudahan dipilih; pilihan diambil dari data bilik). Equipment tunjuk unit belum dipulangkan jika ada. Resource inactive disembunyikan.
- FR4.6 Pemeriksaan bertindih mesti dibuat di peringkat database (transaksi + semakan overlap dalam Server Action), bukan frontend sahaja.

### FR5 - Manage Waiting List (UC05)
- FR5.1 Join Waiting List dari mesej konflik. Entri: resource, slot diingini, status waiting. Slot sama tidak boleh disertai dua kali. Kedudukan queue dipaparkan.
- FR5.2 FIFO ikut masa cipta (BR10).
- FR5.3 Bila slot kosong (batal, tolak), entri waiting pertama jadi notified dengan expires_at = sekarang + 2 jam, dan notifikasi waiting_list_available dihantar.
- FR5.4 Claim & Book Now dalam 2 jam: entri claimed dan borang tempahan dibuka dengan butiran diisi. Selepas 2 jam: expired dan orang seterusnya dimaklumkan.
- FR5.5 Leave Queue: entri left. Jika entri notified, orang seterusnya dimaklumkan.
- FR5.6 Halaman Waiting List: resource, slot, kedudukan, status (In Queue, Notified (2 Hours), Claimed, Expired, Left) dengan baki masa.

### FR6 - View Reservation Calendar (UC06)
- FR6.1 Kalendar default Week, boleh tukar Day / Month. Waktu 08:00 hingga 17:00 (v2.22); tempahan di luar waktu ini ditolak di borang dan di server. Pemilih resource dengan pilihan default Semua bilik, diikuti setiap bilik dan equipment. Dalam Semua bilik, Day view tunjuk satu lajur bagi setiap bilik, Week dan Month tunjuk kod bilik pada setiap tempahan. Butang Previous / Today / Next. Garis merah tanda masa semasa, masa lepas dikelabukan.
- FR6.2 Blok berwarna ikut status bahagian kelulusan resource itu (pending, approved). Bahagian yang ditolak tidak dipaparkan.
- FR6.3 Staff: slot kosong akan datang boleh diklik untuk buka borang tempahan. Dalam Semua bilik (Week), klik slot kosong tunjuk senarai bilik aktif yang kosong pada masa itu dan pilihan Tempah peralatan sahaja. Tempahan sendiri diserlahkan dan boleh dibuka. Tempahan orang lain tunjuk Reserved sahaja. Klik slot sibuk tunjuk pilihan Join Waiting List.
- FR6.4 Admin: nampak semua tajuk dan peminta, tidak boleh buat tempahan dari kalendar.
- FR6.5 Resource bukan active tunjuk notis dan tidak boleh ditempah. Untuk equipment, blok tidak bermakna penuh, slot boleh ditempah selagi ada unit.
- FR6.6 Mobile (360px) auto guna Day view, desktop guna Week.

### FR7 - View Notifications (UC07)
- FR7.1 Notifikasi dalam sistem, dan setiap notifikasi juga dihantar ke emel penerima dalam bahasa pilihannya dengan pautan ke halaman berkaitan (v2.23). Emel dihantar selepas tindakan selesai supaya tidak melambatkan sistem; kegagalan emel tidak membatalkan tindakan dan dicuba semula (paling banyak 3 kali, notifikasi 24 jam terakhir sahaja). Tiada WhatsApp atau SMS.
- FR7.2 Tujuh jenis sahaja: booking_submitted, booking_approved, booking_rejected, booking_cancelled, cancel_request, waiting_list_available, booking_updated (v2.24, kepada Admin bila Staff ubah tempahan pending).
- FR7.3 Senarai terbaru dahulu, belum dibaca diserlahkan. Loceng header tunjuk bilangan belum dibaca. Klik tandakan baca dan buka tempahan / waiting list berkaitan. Butang Mark all as read.
- FR7.4 Gunakan Realtime Supabase hanya untuk notifikasi / status tempahan.

### FR8 - Manage Resources (UC08)
- FR8.1 Dua tab: Meeting Rooms, IT Equipment. Tambah, edit, padam.
- FR8.2 Medan: Nama (wajib), Kapasiti (bilik) / Jumlah Unit (equipment) (integer lebih 0, wajib), Lokasi, Kemudahan / Spesifikasi, Status (wajib), Gambar (pilihan, mampat kurang 1MB).
- FR8.3 Padam = soft delete: status jadi inactive supaya sejarah tempahan kekal. Resource bukan active tidak boleh ditempah (BR6).
- FR8.6 (v2.26) Jadual penyelenggaraan di /admin/maintenance: Admin Bilik untuk bilik, Admin IT untuk peralatan (seluruh jenis). Medan: sumber, tarikh/masa mula, tarikh/masa tamat, sebab (wajib, maksimum 500 aksara). Server (schedule_maintenance) tolak tempoh bertindih untuk sumber sama, batal tempahan aktif yang bertindih dengan notifikasi kepada peminta, dan rekod log. Semakan pertindihan tempahan (BR4, BR5) menganggap tempoh penyelenggaraan sebagai tidak tersedia. Status sumber jadi maintenance semasa tempoh berjalan dan kembali active selepas tamat. Status jadual: scheduled, in_progress, completed, cancelled. Admin boleh batal (belum bermula) atau tamatkan awal (sedang berjalan).

### FR9 - Process Reservation (UC09)
Halaman /admin/approvals: satu senarai Perlu Tindakan dengan penapis Semua / Kelulusan / Permohonan Batal / Pulangan. Susunan paling mendesak dahulu: permohonan batal, pulangan lewat, kelulusan (paling lama dihantar dahulu), pulangan dalam tempoh. Jenis item:
- FR9.1 Pending Approval: setiap tempahan tunjuk peminta, masa, tujuan dan kad setiap bahagian. Approve atau Reject Request dibuat setiap bahagian (bilik dan equipment bebas). Tolak WAJIB isi Rejection Reason (BR8). Selepas setiap keputusan, status keseluruhan dikira semula (BR7) dan peminta dimaklumkan.
- FR9.2 Cancellation Requests: Confirm Cancellation batalkan tempahan, maklumkan peminta dan proses waiting list.
- FR9.3 Equipment Returns: equipment dalam bahagian yang diluluskan dan belum dipulangkan. Confirm Return rekod pemulangan. Bila semua equipment dipulangkan dan tempahan sudah tamat, status jadi completed. Item lewat ditandakan amaran (tiada notifikasi tambahan).
- FR9.4 Bilik tiada proses pemulangan. Tempahan bilik sahaja jadi completed bila masa tamat lepas.
- FR9.5 Setiap keputusan direkod: siapa, bila, nota.
- FR9.6 Status keseluruhan (BR7): selagi ada bahagian pending, status pending; bila semua bahagian sudah diputuskan, jika sekurang-kurangnya satu bahagian lulus jadi approved, jika semua ditolak jadi rejected. Bahagian yang ditolak dipaparkan dengan sebabnya dalam butiran tempahan.
- FR9.7 Penolakan satu bahagian melepaskan slot resource bahagian itu sahaja (bahagian lain kekal) dan waiting list untuk resource itu diproses.
- FR9.8 Log aktiviti: rekod siapa lulus / tolak / batal / sahkan pulang dan bila, untuk kiraan laporan (contoh Booking Conflict Rate, Average Approval Time) dan jejak audit dalam database. Tidak dipaparkan dalam UI (PRD v2.7).

### FR10 - Generate Usage Report (UC10)
- FR10.1 Halaman /reports (Admin sahaja). Tapis tempoh dan resource. Tempoh: satu bulan (12 bulan terkini), 6 bulan berakhir pada bulan dipilih, atau satu tahun (tahun semasa dan 2 tahun sebelumnya). Semua penunjuk, carta, jadual dan CSV ikut tempoh dipilih. Carta trend untuk satu bulan tunjuk 6 bulan hingga bulan itu.
- FR10.2 Penunjuk: Total Bookings, Booking Conflict Rate, Average Approval Time, Cancellation Rate, Most Frequently Used Resources, Monthly Reservation Trend. Carta (v2.32): trend bulanan dipecah ikut status, heatmap Waktu Sibuk (hari × jam), Trend Kelulusan dan Konflik setiap bulan. Jadual (v2.27): Penggunaan Sumber (semua bilik dan peralatan, termasuk yang tidak digunakan), Rekod Pinjaman & Pemulangan, Kekerapan Penyelenggaraan.
- FR10.3 Export Report (CSV): rujukan, tajuk, peminta, jabatan, mula, tamat, status, resource, tarikh cipta. Halaman Dashboard tunjuk 5 tempahan terbaru sahaja; senarai penuh dalam CSV dan PDF. Setiap jadual v2.27 ada butang CSV sendiri (penggunaan sumber, pinjaman dan pemulangan, penyelenggaraan); Rekod Pinjaman di skrin tunjuk 10 terbaru.
- FR10.4 getReport dan exportReportCSV mesti semak peranan Admin di server.
- FR10.5 (v2.21) Export Report (PDF): butang di sebelah CSV buka dialog cetak pelayar (Simpan sebagai PDF), A4. PDF ialah dokumen laporan rasmi, bukan salinan skrin Dashboard: kepala (RAC, sistem, "LAPORAN PENGGUNAAN"), blok maklumat (tempoh, sumber, no. laporan RPT-<tempoh>, tarikh jana, nama Admin), jadual bergaris senarai penuh tempahan dalam tempoh, ringkasan penunjuk dengan JUMLAH TEMPAHAN, jadual ikut status, sumber paling kerap digunakan dan trend bulanan (jadual, tiada carta), ruang tandatangan Disediakan / Disahkan oleh, dan nota cara kiraan. Hitam dan kelabu sahaja; cetakan sentiasa tema cerah. Halaman /reports kekal Admin sahaja, jadi PDF juga Admin sahaja.

### FR11 - Dashboard Ringkas
- FR11.1 Staff: tiada dashboard berasingan. Kalendar (FR6) ialah halaman utama Staff.
- FR11.2 Admin: tiada dashboard berasingan. Halaman Laporan (FR10) ialah halaman utama Admin dan bermula dengan ringkasan hari ini (v2.28, v2.29): salam dengan nama di bawah tajuk, penunjuk Menunggu Kelulusan (bahagian sendiri), Tempahan Hari Ini, Bilik Kosong Sekarang (Admin Bilik) atau Peralatan Sedang Dipinjam (Admin IT), dan Waiting List Aktif; senarai tempahan hari ini; lima kelulusan menunggu paling lama; graf donut status bilik atau unit peralatan semasa dengan bilangan resource dalam penyelenggaraan. Log aktiviti tidak dipaparkan (v2.7).

### FR12 - Dwibahasa dan Tema
- FR12.1 Toggle BM / EN di header. Default ikut bahasa pelayar, jika tiada, BM.
- FR12.2 Semua string UI dalam ms.json / en.json. Jangan hardcode string dalam komponen.
- FR12.3 Pilihan bahasa dan tema disimpan dalam profil dan kekal selepas log masuk semula.
- FR12.4 Dark Mode toggle. Warna ikut DESIGN_SYSTEM.md. Default Light.

### FR13 - Manage Users (UC11, v2.20)
- FR13.1 Halaman /admin/users (Admin sahaja): senarai semua pengguna dengan nama, emel, bahagian, peranan, status (Aktif / Tidak aktif) dan tarikh daftar. Tab Semua / Aktif / Tidak aktif dan carian nama, emel atau bahagian.
- FR13.2 Admin boleh nyahaktif akaun pengguna lain dengan sebab wajib, dan aktifkan semula. Admin tidak boleh ubah status akaun sendiri. Akaun tidak aktif tidak boleh log masuk (mesej "Akaun tidak aktif"), menempah atau masuk waiting list; semakan dibuat di server dan database. Semasa nyahaktif, tempahan pending / approved yang belum bermula dibatalkan (notifikasi booking_cancelled sedia ada) dan slotnya diproses untuk waiting list (BR10); entri waiting list pengguna ditamatkan. Tempahan yang sedang berlangsung dan peralatan belum dipulangkan tidak diubah. Profil, tempahan dan log tidak dipadam, jadi laporan kekal tepat. Admin yang dinyahaktif hilang semua hak Admin.
- FR13.3 Halaman /admin/users/[id]: maklumat akaun, siapa dan bila akaun dinyahaktif serta sebabnya, tab Sejarah Tempahan (semua tempahan pengguna) dan tab Log Aktiviti (tindakan oleh pengguna, tindakan Admin ke atas akaunnya, dan keputusan pada tempahannya, 50 terkini).
- FR13.4 Nyahaktif dan aktif semula ditulis dalam activity_logs (user_deactivated, user_reactivated) dengan target_user_id. Tiada ubah peranan dan tiada padam akaun dari UI.

## 8. Business Rules

| ID | Peraturan |
| --- | --- |
| BR1 | Hanya pengguna yang log masuk dengan emel RAC rasmi (@rac.gov.my) boleh guna sistem. Profil pengguna pertama kali dicipta automatik dengan peranan Staff. Peranan Admin ditetapkan oleh pentadbir sistem dalam database. |
| BR2 | Tempahan 30 minit hingga 8 jam dan tidak boleh bermula pada masa lepas. |
| BR3 | Satu tempahan ada paling banyak 1 bilik dan sebarang bilangan equipment (sekurang-kurangnya 1 resource). |
| BR4 | Bilik tidak boleh ditempah jika tempahan lain berstatus pending atau approved bertindih, kecuali bahagian bilik tempahan itu ditolak. |
| BR5 | Kuantiti equipment diminta kurang atau sama dengan jumlah unit tolak unit sudah ditempah pada julat masa itu. Unit yang belum dipulangkan selepas tempahan tamat kekal dikira dipinjam sehingga Admin Confirm Return. |
| BR6 | Resource berstatus maintenance, damaged atau inactive tidak boleh ditempah. |
| BR7 | Status keseluruhan dikira daripada bahagian (lihat FR9.6). Penolakan satu bahagian tidak menolak bahagian lain. |
| BR8 | Penolakan wajib ada sebab. |
| BR9 | Batal terus jika lebih 24 jam sebelum mula (v2.27). Dalam 24 jam, Staff hantar permohonan dengan sebab dan Admin sahkan. Admin boleh batal bila-bila masa. |
| BR10 | Waiting list FIFO. Bila slot kosong, orang pertama dimaklumkan dan ada 2 jam untuk claim, selepas itu entri tamat dan orang seterusnya dimaklumkan. |

## 9. Kitar Status

Tempahan: pending ke approved ke completed; pending ke rejected (semua bahagian ditolak); mana-mana status aktif (pending, approved) ke cancelled.
Bahagian kelulusan: pending, approved, rejected (sebab wajib).
Waiting list: waiting ke notified ke claimed; notified ke expired; waiting / notified ke left.
Tiada kitar status akaun pengguna.

## 10. Non-Functional Requirements

- NFR1 Prestasi: Kalendar Week load kurang 2 saat dalam rangkaian biasa. Conflict check kurang 500ms.
- NFR2 Keselamatan: Supabase RLS ON untuk semua table. Staff tak boleh baca butiran tempahan orang lain. Semua query ikut auth.uid(). Pengesahan identiti melalui Supabase Auth (emel dan kata laluan, di-hash oleh Supabase). Sistem tidak simpan kata laluan dalam table sendiri. Semua route dan Server Action semak peranan.
- NFR3 Free Tier: Mesti muat dalam Supabase Free + Vercel Hobby. Elak query N+1. Realtime hanya untuk notifikasi / status tempahan. Elak cron berat.
- NFR4 Responsive: Mobile 360px hingga desktop 1440px.
- NFR5 Kebolehcapaian: Kontras ikut WCAG, semua butang ada label, fokus keyboard boleh guna.
- NFR6 Kebolehpercayaan: Double-booking mesti mustahil di peringkat database, guna transaction + semakan overlap dalam Server Action, bukan frontend sahaja.

## 11. Aliran Tempahan - Ringkasan

1. Staff Sign in with RAC email (UC01). Profil Staff dicipta automatik jika kali pertama.
2. Staff tengok Kalendar Week (UC06), klik slot kosong, isi borang bilik + equipment (UC03).
3. Sistem semak availability (UC04). Jika overlap, block dan tawarkan Join Waiting List (UC05).
4. Hantar: status pending, notifikasi ke Admin dan Staff (UC07).
5. Admin lulus / tolak bahagian bilik dan bahagian equipment berasingan (UC09).
6. Semua lulus: status approved, Staff dimaklumkan.
7. Bila tempahan tamat, bilik completed. Equipment menunggu Confirm Return oleh Admin.
8. Bila cancel / tolak: proses waiting list (UC05).
9. Admin lihat laporan dan eksport CSV (UC10).

## 12. Kriteria Penerimaan (Definition of Done)

- Hanya emel @rac.gov.my boleh daftar dan log masuk. /register cipta akaun Staff terus aktif. Profil Staff dicipta automatik.
- Admin ditetapkan dalam database. /admin/users hanya untuk nyahaktif, aktif semula dan sejarah pengguna (v2.20), tiada ubah peranan. Tiada peranan it_admin.
- Akaun yang dinyahaktif tidak boleh log masuk atau menempah, tempahan akan datangnya dibatalkan, dan sejarahnya kekal.
- Tak boleh buat tempahan bertindih untuk resource yang sama, diuji dengan 2 tempahan serentak.
- Tempahan campur bilik + equipment ada dua bahagian kelulusan dan status keseluruhan betul (BR7).
- Staff hanya nampak Reserved untuk tempahan orang lain.
- Rejection tanpa sebab ditolak oleh sistem.
- Waiting list: orang pertama dapat notifikasi, ada 2 jam untuk claim, kemudian orang seterusnya.
- Cancel lebih 24 jam terus, kurang 24 jam perlu mohon + sebab, Admin sahkan (v2.27).
- Telefon wajib sebelum menempah; tempahan beberapa tarikh melangkau tarikh bertindih sahaja; laporan penggunaan sumber, pinjaman dan pemulangan serta penyelenggaraan boleh dieksport ke CSV (v2.27).
- Hanya Admin boleh Confirm Return.
- Resource bukan active tidak boleh ditempah (termasuk semakan di server).
- 7 jenis notifikasi dalam sistem berfungsi, dan salinan emel diterima (atau di peti EMAIL_TEST_INBOX) (v2.23, v2.24).
- Jadual penyelenggaraan menyekat tempahan dalam tempohnya, membatalkan tempahan bertindih dengan notifikasi, dan menukar status sumber ke maintenance lalu kembali active secara automatik (v2.26).
- Admin Bilik hanya boleh lulus / tolak bahagian bilik dan urus bilik; Admin IT hanya bahagian equipment, pemulangan, equipment dan pengguna; kedua-dua nampak laporan (v2.25).
- Staff boleh ubah tempahan pending sebelum keputusan Admin; butang hilang selepas mana-mana bahagian diputuskan; ubah ke slot bertindih ditolak (v2.24).
- Lupa kata laluan: emel reset diterima, pautan tetapkan kata laluan baharu, pautan luput atau sudah diguna ditolak (v2.23).
- Kalendar Week default, boleh tukar Day / Month.
- Toggle BM/EN dan Dark Mode berfungsi pada semua halaman utama.
- Laporan, CSV dan PDF boleh dieksport, nombor betul, Booking Conflict Rate dikira sebenar (bukan nilai tetap 0), dan hanya Admin boleh akses.
- Tiada kata laluan atau akaun demo hardcode dalam kod.

## 13. Penilaian FYP

Sistem mesti boleh ukur: masa nak siapkan satu tempahan, kadar double-booking sebelum vs selepas, masa approval purata, skor SUS. Sebab itu, simpan created_at, decided_at / approved_at, cancelled_at untuk setiap tempahan dan bahagian kelulusan.

## 14. Andaian dan Risiko

- Andaian: Semua Staff ada emel @rac.gov.my yang aktif.
- Andaian: Senarai 10 bilik dan kuantiti equipment adalah nilai awal, Admin boleh betulkan dalam sistem.
- Keputusan (v2.16): Log masuk emel dan kata laluan melalui Supabase Auth, menggantikan SSO Google Workspace (v2.11).
- Risiko (v2.19): Tiada pengesahan emel, jadi seseorang boleh daftar dengan emel @rac.gov.my milik orang lain. Mitigasi: hanya domain @rac.gov.my diterima, peranan sentiasa staff, dan pentadbir sistem boleh padam akaun di Supabase Dashboard.
- Risiko: Supabase Free Tier limit, mitigasi dengan query cekap dan gambar resource dimampat kurang 1MB.
- Risiko (v2.23): Had Gmail SMTP (lebih kurang 500 emel sehari) dan emel boleh masuk spam. Mitigasi: notifikasi dalam sistem kekal sumber utama, emel hanya salinan. App Password disimpan dalam pemboleh ubah persekitaran sahaja.

## 15. Nota Penjajaran

Ciri berikut dalam PRD ini tiada dalam prototaip / UCD (ditambah atas pilihan anda). Jika disahkan tidak perlu, buang supaya selaras dengan SRS:
- Kalendar Day / Month (prototaip Week sahaja)
- Dashboard Admin (FR11)
- Carian dan tapis tempahan (FR3.4)
- Gambar resource (pilihan) dan log aktiviti untuk audit, tidak dipaparkan (FR9.8)
- Dark Mode (FR12.4)

Perkara dalam kod Next.js sedia ada yang mesti diubah mengikut PRD ini: buang kelulusan akaun (pending / suspended), /admin/users versi lama, peranan it_admin, kelayakan admin demo hardcode dalam actions/auth.ts; tambah semakan peranan pada getReport dan exportReportCSV; gantikan doubleBookingCount = 0 dengan pengiraan sebenar; tambah semakan BR6 dalam createBooking.
