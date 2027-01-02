# DESIGN_SYSTEM.md - Shared Resource Reservation System for RAC

Versi: 2.0
Sumber utama: PRD.md dan ARCHITECTURE.md
UI dwibahasa BM / EN. Semua string dari messages/ms.json dan en.json. Jangan hardcode string dalam komponen.

## 1. Prinsip Reka Bentuk

1. Jelas dulu, cantik kemudian. Staff mesti nampak slot kosong dalam 3 saat.
2. Satu skrin, satu tugas utama. Borang tempahan, kelulusan admin dan kalendar jangan campur.
3. Warna bawa maksud status. Jangan guna warna sama untuk maksud berbeza.
4. Mobile dulu untuk kalendar Day, desktop untuk Week. Julat 360px hingga 1440px.
5. Boleh guna dengan keyboard sahaja. Semua butang ada label yang jelas.

## 2. Palet Warna

Guna CSS variables supaya Dark Mode hanya tukar nilai, bukan komponen.

### Light Mode - Default

| Token | Nilai | Guna untuk |
| --- | --- | --- |
| --background | #F8FAFC | Latar halaman |
| --surface | #FFFFFF | Kad, dialog, jadual |
| --surface-muted | #F1F5F9 | Latar sekunder, bar kalendar |
| --border | #E2E8F0 | Garis kad dan input |
| --text | #0F172A | Teks utama |
| --text-muted | #64748B | Teks sekunder, label |
| --primary | #1D4ED8 | Butang utama, pautan, aktif |
| --primary-hover | #1E40AF | Hover butang utama |
| --primary-soft | #DBEAFE | Latar lembut untuk pilihan aktif |
| --success | #15803D | Approved, Completed, free now |
| --warning | #B45309 | Pending, Notified, lewat |
| --danger | #DC2626 | Rejected, Cancelled, ralat |
| --info | #0284C7 | Reserved |

### Dark Mode

| Token | Nilai | Guna untuk |
| --- | --- | --- |
| --background | #0F172A | Latar halaman |
| --surface | #1E293B | Kad, dialog, jadual |
| --surface-muted | #334155 | Latar sekunder |
| --border | #334155 | Garis kad dan input |
| --text | #F8FAFC | Teks utama |
| --text-muted | #94A3B8 | Teks sekunder |
| --primary | #60A5FA | Butang utama |
| --primary-hover | #93C5FD | Hover |
| --primary-soft | #1E3A8A | Latar lembut |
| --success | #4ADE80 | Approved |
| --warning | #FBBF24 | Pending |
| --danger | #F87171 | Rejected |
| --info | #38BDF8 | Reserved |

### Gradient Jenama - Halaman Log Masuk dan Daftar Sahaja

| Token | Nilai | Guna untuk |
| --- | --- | --- |
| --brand-from | #0A5CFF | Mula gradient panel kiri /login dan /register |
| --brand-to | #0B3FA0 | Hujung gradient panel kiri /login dan /register |

- Gradient biru ke biru sahaja, sama dalam Light dan Dark Mode. Bukan untuk butang, latar halaman lain atau warna status.
- Tiada warna aksen kuning di luar sidebar. Kuning ambar kekal untuk status pending dan notified (Seksyen 6). Aksen oren RAC (--rac-accent) hanya dalam sidebar, lihat Seksyen 18.
- Borang Log Masuk: input tinggi 48px, radius 10px; butang Log masuk tinggi 48px, radius 10px; butang Tunjuk / Sembunyi kata laluan dalam input (UI sahaja).

Kontras ikut WCAG. Teks utama atas latar mesti cukup jelas. Jangan guna teks kelabu cair atas latar putih.

## 3. Tipografi

- Font: Inter, fallback system-ui, sans-serif.
- Tajuk halaman: 24px, semibold, untuk desktop. 20px untuk mobile.
- Tajuk kad: 16px, semibold.
- Teks badan: 14px, regular, line height 1.5.
- Label borang: 13px, medium.
- Teks kecil: 12px untuk bantuan, masa dan badge.
- Nombor rujukan RAC-YYYY-XXXX guna font mono, 13px, semibold supaya senang salin.

## 4. Layout

### Header

- Kiri: logo RAC ringkas + nama sistem Shared Resource Reservation
- Tengah atau kanan: toggle BM / EN, toggle Light / Dark, loceng notifikasi dengan badge bilangan belum dibaca, menu pengguna dengan nama, peranan dan Sign Out
- Tinggi 64px, sticky, latar surface, garis bawah border

### Navigasi

- Desktop: sidebar kiri atau top nav ikut kesesuaian. Pautan: Dashboard, Calendar, My Bookings, Resources, Waiting List, Notifications, Profile. Admin tambah: Approvals, Manage Resources, Reports.
- Mobile: bottom nav 4 menu, dan butang menu atau Lagi membuka drawer (Seksyen 18). Kalendar auto Day view.
- Pautan aktif guna primary-soft + teks primary + penunjuk kiri atau bawah.

### Kandungan

- Lebar maksimum 1280px, padding 16px mobile, 24px desktop.
- Kad dengan radius 12px, border 1px, shadow lembut sahaja.
- Jarak antara seksyen 24px.

## 5. Komponen shadcn/ui Yang Dibenarkan

Guna komponen ini sahaja bila boleh. Jangan cipta komponen baru yang sama fungsi.

Button, Card, Dialog, Input, Select, Textarea, Badge, Tabs, Table, Calendar, Popover, Toast atau Sonner, DropdownMenu, Avatar, Skeleton, Alert, Separator, Switch, Tooltip.

Butang:

- Primary: latar primary, teks putih, radius 8px, tinggi 40px.
- Secondary: latar surface, border, teks utama.
- Danger: latar danger untuk Reject, Cancel dan Delete.
- Ghost: untuk aksi kecil seperti View.
- Disabled: untuk resource bukan active dan slot lepas.

Borang:

- Label atas input, mesej ralat merah di bawah input, contoh format di bawah input bila perlu.
- Input fokus: garis primary + ring lembut.
- Select untuk bilik, equipment dan status.

## 6. Warna Status - Mesti Konsisten

| Status | Badge | Warna Blok Kalendar |
| --- | --- | --- |
| pending | Kuning ambar, teks gelap | Latar ambar lembut, garis kiri ambar |
| approved | Hijau | Latar hijau lembut, garis kiri hijau |
| rejected | Merah | Latar merah lembut, teks merah gelap |
| cancelled | Kelabu | Latar kelabu, teks dicoret |
| completed | Hijau teal | Latar teal lembut |
| waiting | Kelabu biru | Badge kelabu |
| notified | Kuning ambar, berdenyut lembut | Badge kuning + baki masa |
| claimed | Hijau | Badge hijau |
| expired | Kelabu | Badge kelabu |
| left | Kelabu cair | Badge kelabu cair |

Jangan tukar warna status ikut suka. Warna yang sama mesti muncul di kalendar, My Bookings, Approvals dan Reports.

## 7. Kalendar

- Header kalendar: Previous, Today, Next, tajuk minggu atau bulan, pemilih Day / Week / Month, pemilih resource.
- Grid masa 08:00 hingga 17:00 (PRD v2.22). Garis merah untuk masa semasa. Masa lepas dikelabukan 40 peratus.
- Blok tempahan: radius 8px, padding 8px, tajuk 13px semibold, masa 12px.
- Staff: blok orang lain tunjuk Reserved sahaja, tiada nama dan tajuk, klik tunjuk pilihan Join Waiting List.
- Staff: blok sendiri berlatar biru lembut token primary-soft (#DBEAFE; Dark Mode #1E3A8A) dengan teks warna utama (text), dan ikon orang di sebelah kod bilik, supaya jelas berbeza daripada tempahan orang lain yang kekal berlatar status lembut. Teks masa dalam blok sendiri juga warna utama, bukan text-muted, kerana text-muted di atas primary-soft di bawah 4.5:1. Status tempahan sendiri kekal pada garis kiri warna Seksyen 6. Paparan Month: tempahan sendiri dipapar sebagai pil primary-soft dengan titik status bercincin surface. Legenda "Tempahan Saya" guna gaya yang sama. Tiada palet baharu. Diluluskan pemilik projek 2 Januari 2027, dikemas kini PRD v2.33 (latar lembut menggantikan primary pejal).
- Admin: blok tunjuk tajuk + peminta + resource.
- Slot kosong akan datang: hover tunjuk latar primary-soft + kursor pointer. Klik buka borang dengan tarikh dan masa dah isi.
- Mobile 360px: Day view sahaja, satu lajur, blok penuh lebar.
- Desktop: Week view, 7 lajur.

## 8. Borang Tempahan

### Tempah bilik (halaman bilik)

1. Maklumat bilik - nama, kapasiti, aras, kemudahan
2. Jalur tarikh - 14 hari bermula hari ini, satu baris boleh skrol mendatar
3. Grid slot masa - slot 30 minit 08:00 hingga 17:00. Kosong boleh dipilih, penuh tunjuk Reserved, masa lepas dikelabukan. Klik slot mula, kemudian slot tamat
4. Add-on peralatan IT - butang Tambah Peralatan buka dialog dengan carian, stepper kuantiti dan baki unit. Yang dipilih tunjuk sebagai senarai padat
5. Tajuk (wajib) dan Tujuan (pilihan)
6. Ringkasan dan butang Hantar - melekat di sisi pada desktop

### Tempah peralatan sahaja

1. Tajuk - wajib
2. Tujuan - pilihan, textarea
3. Tarikh - date picker
4. Masa Mula dan Masa Tamat - langkah 30 minit, papar tempoh automatik contoh 2 jam
5. Peralatan - senarai padat yang dipilih + butang Tambah Peralatan (dialog sama seperti add-on), tunjuk baki unit contoh 3 / 5 units
6. Ringkasan - equipment + tempoh + amaran konflik jika ada
7. Butang Submit dan Cancel

Jika konflik:

- Kotak amaran merah: Schedule Conflict Detected!
- Tunjuk sebab: bilik bertindih atau equipment tidak cukup
- Butang Join Waiting List dan butang Ubah Masa

## 9. Halaman Admin Approvals

Satu senarai Perlu Tindakan (PRD v2.10) dengan penapis: Semua, Kelulusan, Permohonan Batal, Pulangan. Paling mendesak di atas.

Kad tindakan:

- Atas: label jenis (dengan ikon), tanda Lewat jika pulangan lewat, rujukan, tajuk, peminta + jabatan, tarikh dan masa
- Permohonan batal dan pulangan lewat: garis kad warna warning
- Tengah: kad bahagian bilik dan kad bahagian equipment, setiap satu ada status, keputusan dan butang Approve atau Reject Request
- Bawah: sebab tolak, siapa dan bila buat keputusan, status pulangan

Reject mesti buka dialog dengan textarea Rejection Reason wajib. Butang Confirm Reject dilumpuhkan selagi kosong.

Equipment Returns:

- Satu kad bagi setiap tempahan, senarai item equipment dengan nama dan kuantiti, tarikh sepatutnya pulang, tanda amaran jika lewat
- Butang Confirm Return untuk setiap item. Hanya Admin nampak butang ini.

## 10. My Bookings, Resources, Waiting List, Notifications

### My Bookings

- Tab: All, Pending Approval, Approved, Rejected, Cancelled, Completed
- Carian ikut rujukan, tajuk dan resource
- Tapis ikut tarikh dan jenis resource
- Jadual: Rujukan, Tajuk, Tarikh Masa, Resource, Status, Tindakan View
- Klik baris buka butiran penuh

### Resources

- Kad grid 2 lajur desktop, 1 lajur mobile
- Kad tunjuk gambar pilihan, nama, kapasiti atau unit, lokasi, kemudahan, penunjuk free now atau busy now atau x/y units
- Butang Book dan View Calendar
- Tapis jenis dan carian nama

### Waiting List

- Senarai dengan resource, slot, kedudukan contoh Queue #2, status, baki masa untuk notified
- Butang Claim and Book Now untuk notified, Leave Queue untuk waiting dan notified

### Notifications

- Senarai terbaru dahulu
- Belum dibaca: latar primary-soft + titik biru + teks semibold
- Sudah dibaca: latar biasa
- Klik tandakan baca dan buka tempahan atau waiting list berkaitan
- Butang Mark all as read di atas

## 11. Dashboard Ringkas

### Staff

- Kad: Tempahan Akan Datang, Tempahan Menunggu, Notifikasi Terbaru
- Senarai 5 teratas, pautan View All

### Admin

- Salam ringkas dengan nama di bawah tajuk Dashboard. Tiada kad salam, tiada butang pendua (sidebar dan penunjuk sudah memaut ke Kelulusan dan Kalendar)
- Empat penunjuk dengan ikon dalam bulatan lembut: Menunggu Kelulusan, Tempahan Hari Ini, Bilik Kosong Sekarang (Admin Bilik) atau Peralatan Sedang Dipinjam (Admin IT), Waiting List Aktif. Setiap satu pautan ke halaman berkaitan
- Satu baris tiga kad: graf donut status bilik (Kosong, Sedang digunakan, Penyelenggaraan) atau unit peralatan (Tersedia, Dipinjam, Lewat dipulangkan, Penyelenggaraan) dengan legenda bertulis dan bilangan, senarai tempahan hari ini, dan lima kelulusan menunggu paling lama
- Warna segmen donut ikut token status Seksyen 2 dan 6 (success, info, warning, kelabu). Label dan bilangan sentiasa ditulis, warna bukan satu-satunya petunjuk
- Gaya kaca ikut Seksyen 19

## 12. Reports

- Tapis bulan dan resource di atas
- 6 kad penunjuk: Total Bookings, Booking Conflict Rate, Average Approval Time, Cancellation Rate, Most Frequently Used Resources, Monthly Reservation Trend
- Graf bar bertindan untuk trend bulanan, dipecah ikut status (Selesai, Diluluskan, Menunggu, Ditolak, Dibatalkan) dengan warna Seksyen 6, legenda bertulis dan jumlah di atas setiap bar (PRD v2.32)
- Heatmap Waktu Sibuk: grid Isnin hingga Jumaat × 08:00 hingga 17:00, satu hue (primary) lima tahap cerah ke gelap, nombor ditulis dalam setiap petak, legenda Kurang / Lebih (PRD v2.32)
- Trend Kelulusan dan Konflik: dua graf garisan kecil berasingan (purata masa kelulusan, kadar konflik), satu siri setiap graf, tiada dua paksi, nilai terkini dan nilai tertinggi ditulis (PRD v2.32)
- Semua graf SVG atau div sendiri tanpa pustaka carta, dengan jadual sr-only untuk pembaca skrin. Cetakan PDF kekal jadual sahaja (FR10.5)
- Butang Export Report (CSV) di kanan atas
- Jadual ringkas dengan lajur: Rujukan, Tajuk, Peminta, Jabatan, Mula, Tamat, Status, Resource, Tarikh Cipta

## 13. Keadaan Kosong, Loading dan Ralat

- Kosong: ikon ringkas, tajuk Tiada tempahan lagi atau No bookings yet, teks bantuan, butang Buat Tempahan
- Loading: skeleton untuk kad dan jadual, bukan spinner penuh halaman
- Ralat: alert merah dengan mesej jelas dalam bahasa dipilih, butang Cuba Lagi
- Tiada akses: mesej Anda tiada akses ke halaman ini, butang Kembali ke Calendar

## 14. Kebolehcapaian

- Semua butang ada label teks atau aria-label
- Fokus keyboard nampak dengan ring primary
- Kontras ikut WCAG AA
- Input ada label yang dikaitkan dengan id
- Dialog boleh tutup dengan Esc dan fokus kembali ke butang asal
- Jangan guna warna sahaja untuk bezakan status. Tambah teks status dan ikon.

## 15. Dwibahasa - Contoh Kunci

Semua kunci dalam ms.json dan en.json. Contoh:

- nav.calendar: Kalendar / Calendar
- booking.title: Tajuk / Title
- booking.submit: Hantar Tempahan / Submit Booking
- booking.conflict: Schedule Conflict Detected! / Schedule Conflict Detected!
- approval.approve: Lulus / Approve
- approval.reject: Tolak / Reject
- waiting.join: Join Waiting List / Join Waiting List
- common.cancel: Batal / Cancel
- common.save: Simpan / Save

Jangan campur BM dan EN dalam satu ayat UI. Jika kunci tiada, fallback ke BM.

## 16. Gambar

- Gambar resource pilihan, nisbah 16:9, radius 12px
- Jika tiada gambar, tunjuk placeholder dengan ikon bilik atau equipment dan nama
- Mampat kurang 1MB sebelum upload
- Alt text ikut nama resource dalam bahasa dipilih

## 17. Animasi dan Smooth Scroll

Diluluskan pemilik projek pada 16 Disember 2026. Pustaka: GSAP (ScrollTrigger, SplitText), Motion (motion/react) dan Lenis. Jangan tambah pustaka animasi lain.

- Semua animasi dimatikan bila pengguna pilih kurangkan gerakan (prefers-reduced-motion). Lenis juga tidak dijalankan.
- Animasi tidak boleh menyekat interaksi. Durasi 0.2 hingga 0.6 saat, ease keluar, tiada lantunan besar.
- Halaman mesti kekal siap dimuat bawah 2 saat (Kalendar Week termasuk).
- Animasi hanya di halaman dalam sistem (AppShell). Halaman Log Masuk dan Daftar tiada animasi masuk.
- Cetakan PDF: semua elemen animasi dipaparkan penuh.

| Penanda / komponen | Kesan | Guna untuk |
| --- | --- | --- |
| data-split pada tajuk PageHeader | Tajuk muncul ikut perkataan (SplitText), 0.5s | Tajuk utama halaman sahaja |
| data-reveal | Pudar + naik 16px berperingkat bila masuk skrin (ScrollTrigger.batch) | Kad Dashboard, baris jadual, kad senarai |
| data-reveal="bar" | Bar tumbuh dari bawah | Carta trend Dashboard |
| data-count | Nombor dikira naik dari 0 | Nombor KPI Dashboard (bukan peratus) |
| LinkTabs, pemilih Day / Week / Month | Penanda aktif meluncur (Motion layoutId) | Tab dan penapis |
| Grid kalendar | Pudar + naik 8px bila tukar tempoh, paparan atau resource (AnimatePresence) | Kalendar |
| Lenis | Tatal licin pada viewport utama; kawasan tatal sendiri dan dialog tatal seperti biasa | Semua halaman dalam sistem |
| Hover kad resource | Naik 2px + bayang sederhana | Kad yang boleh diklik sahaja |

Warna, radius dan bayang tetap ikut seksyen lain. Animasi tidak menukar warna status.

## 18. Sidebar Glass V10

Diluluskan pemilik projek pada 28 Disember 2026. Gaya glass, gradient navy dan radius besar dibenarkan untuk sidebar desktop sahaja. Kandungan halaman, kad, borang dan warna status kekal ikut Seksyen 2 hingga 6.

| Token | Nilai | Guna untuk |
| --- | --- | --- |
| --sidebar-from | #1E2A78 | Gradient sidebar, atas |
| --sidebar-to | #0B1437 | Gradient sidebar, bawah |
| --sidebar-text | #F8FAFC | Teks utama dalam sidebar |
| --sidebar-muted | #B8C4E6 | Teks sekunder dan ikon tidak aktif (kontras sekurang-kurangnya 7:1 atas navy) |
| --rac-accent | #F7941D | Oren logo RAC: butang tindakan, badge kiraan dan cincin fokus dalam sidebar sahaja |
| --rac-accent-foreground | #0B1437 | Teks atas oren (navy, bukan putih) |

- Sidebar sama dalam Light dan Dark Mode. Ia guna token Dark Mode untuk titik status supaya jelas atas navy.
- Collapsed: pill menegak 76px, radius penuh, ikon sahaja dengan tooltip di kanan. Expanded: panel 288px, radius 28px. Margin 16px dari tepi skrin.
- Hover dan aktif: pill putih, teks dan ikon navy. Pill meluncur antara menu (Motion layoutId, 0.25 saat).
- Expand / collapse: lebar sahaja dianimasi, 0.4 saat, cubic-bezier(0.32, 0.72, 0, 1). Ikon kekal di kolum 44px yang sama. Label pudar masuk 0.12 saat selepas panel mula terbuka.
- Pilihan disimpan dalam cookie. Tiada pilihan: collapsed bawah 1280px, expanded dari 1280px.
- Badge hanya untuk tindakan yang menunggu pengguna itu (kelulusan menunggu, tawaran waiting list) dan disembunyikan bila 0.
- Seksyen Status Hari Ini: titik warna sentiasa bersama label teks dan kiraan sebenar.
- Tiada carian, rail sisi atau latar berbintang. Oren tidak digunakan untuk status.
- Bawah 1024px: tiada pill. Topbar ada butang menu dan bottom nav kekal 4 menu; butang menu dan butang Lagi membuka drawer dari kiri (panel navy sama, lebar maksimum 320px, margin 12px). Drawer ditutup dengan X, klik overlay, Escape atau bila menu diklik; fokus kembali ke butang yang membukanya.
- Sasaran sentuh 44px dalam drawer dan pada skrin sentuh. Dark Mode halaman: garis tepi sidebar lebih terang (putih 18%).

## 19. Dashboard Glass

Diluluskan pemilik projek pada 28 Disember 2026. Halaman Dashboard (/reports) sahaja. Halaman lain kekal ikut Seksyen 4.

- Latar ambient: dua cahaya radial sangat lembut, biru primary dan oren RAC (--rac-accent), di belakang kandungan. Tiada ungu, tiada neon, tiada latar berbintang.
- Kad penunjuk dan salam: kaca separa lutsinar (surface 78%, teks sekunder kekal sekurang-kurangnya 4.5:1), blur 14px, garis putih separa lutsinar, highlight nipis di atas, bayang lembut berlapis. Radius 16px.
- Kad yang ada jadual atau senarai panjang: hampir pejal (surface 94%) supaya teks senang dibaca.
- Dark Mode: garis putih 10%, latar kad surface gelap separa lutsinar. Teks utama dan sekunder kekal token Seksyen 2.
- Hover kad pautan: naik 2px dan bayang sedikit lebih jelas. Status kekal guna warna dan label Seksyen 6. Oren hanya untuk aksen kecil, tidak untuk status.
- Cetakan PDF tidak berubah (ReportDocument).