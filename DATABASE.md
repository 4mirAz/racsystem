# DATABASE.md - Shared Resource Reservation System for RAC

Versi: 2.0
Sumber utama: PRD.md dan ARCHITECTURE.md
Database: Supabase Postgres. Semua masa simpan sebagai timestamptz UTC.

## 1. Ringkasan Table

| Table | Tujuan |
| --- | --- |
| profiles | Profil pengguna, peranan staff, room_admin atau it_admin (PRD v2.25) |
| rooms | 10 Bilik Mesyuarat |
| equipments | Peralatan IT |
| reservations | Tempahan utama |
| approval_sections | Bahagian kelulusan bilik dan equipment |
| reservation_items | Butiran resource dalam tempahan + status pulangan |
| waiting_list | Senarai menunggu FIFO |
| notifications | Notifikasi dalam sistem, salinan ke emel (PRD v2.23) |
| activity_logs | Log aktiviti ringkas |
| maintenance_schedules | Jadual penyelenggaraan bilik dan peralatan (PRD v2.26) |

Tiada table users tambahan. Tiada table untuk kelulusan akaun. Peranan (PRD v2.25) disimpan dalam profiles.role: staff, room_admin, it_admin.

## 2. profiles

Dicipta automatik oleh trigger handle_new_user bila akaun dicipta dalam Supabase Auth (PRD v2.16).

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK | FK ke auth.users.id |
| email | text unique not null | Mesti berakhir @rac.gov.my, baca sahaja di UI |
| full_name | text not null | Min 2 aksara |
| department | text | Boleh kosong pada awal, boleh edit |
| position | text nullable | Jawatan, maksimum 100 aksara. Wajib di borang daftar dan Profil (PRD v2.27) |
| phone | text nullable | Wajib sebelum menempah, disemak oleh create_reservations (PRD v2.27) |
| language | text not null default ms | ms atau en |
| theme | text not null default light | light atau dark |
| role | text not null default staff | staff, room_admin (Admin Bilik) atau it_admin (Admin IT) sahaja (PRD v2.25) |
| created_at | timestamptz default now() | |
| updated_at | timestamptz default now() | |
| is_active | boolean not null default true | PRD v2.20. false = dinyahaktif Admin, tidak boleh log masuk atau menempah |
| deactivated_at | timestamptz nullable | Wajib bila is_active false |
| deactivated_by | uuid nullable FK profiles.id | Admin yang nyahaktif |
| deactivation_reason | text nullable | Sebab wajib semasa nyahaktif |

Peranan admin ditetapkan terus dalam database oleh pentadbir sistem. Tiada UI untuk ubah peranan. Status aktif diubah hanya melalui fungsi set_user_active (Admin IT sahaja, FR13, PRD v2.25).

## 3. rooms - Seed 10 Bilik

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| code | text unique not null | BM-01 hingga BM-10 |
| name | text not null | Contoh: Meeting Room 1 |
| capacity | int not null | Lebih 0 |
| floor | int not null | 1 hingga 4 |
| location | text | Contoh: Level 2, Blok A |
| facilities | text[] default {} | Contoh: whiteboard, TV |
| image_url | text nullable | Pilihan, kurang 1MB selepas mampat |
| status | text not null default active | active, maintenance, damaged, inactive |
| created_at | timestamptz default now() | |
| updated_at | timestamptz default now() | |

Seed awal:

| Code | Nama | Kapasiti | Nota |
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

Padam = soft delete. Status jadi inactive supaya sejarah kekal.

## 4. equipments - Seed Peralatan IT

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| name | text unique not null | Projector, Laptop, Camera, Green Screen, Lighting Kit |
| total_units | int not null | Lebih 0 |
| specs | text | Spesifikasi ringkas |
| image_url | text nullable | Pilihan, kurang 1MB |
| status | text not null default active | active, maintenance, damaged, inactive |
| created_at | timestamptz default now() | |
| updated_at | timestamptz default now() | |

Seed awal:

| Nama | Kuantiti Awal | Unit |
| --- | --- | --- |
| Projector | 5 | unit |
| Laptop | 8 | unit |
| Camera | 3 | unit |
| Green Screen | 2 | unit |
| Lighting Kit | 4 | set |

Kuantiti tersedia dikira: total_units tolak jumlah unit dalam tempahan aktif yang bertindih dan belum dipulangkan. Jangan simpan baki sebagai lajur tetap.

## 5. reservations

Satu tempahan ada paling banyak 1 bilik dan sebarang bilangan equipment, sekurang kurangnya 1 resource.

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| reference_number | text unique not null | Format RAC-YYYY-XXXX, contoh RAC-2026-0042 |
| requester_id | uuid not null FK profiles.id | |
| title | text not null | Tajuk tempahan |
| purpose | text nullable | Tujuan |
| refreshment_provider | text nullable, check in ('admin_unit','finance_unit','property_unit','development_unit','meeting_secretariat') | Makan/Minum disediakan oleh (PRD FR3.9). Mesti null jika tempahan tiada bilik |
| start_at | timestamptz not null | |
| end_at | timestamptz not null | end_at lebih besar dari start_at, tempoh 30 minit hingga 8 jam |
| batch_id | uuid nullable | Sama untuk tempahan yang dihantar bersama (PRD FR3.8). Null untuk tempahan satu tarikh |
| status | text not null default pending | pending, approved, rejected, cancelled, completed |
| cancel_reason | text nullable | Sebab batal terus atau sebab Admin batal |
| cancel_request_reason | text nullable | Sebab mohon batal kurang 24 jam (PRD v2.27) |
| cancel_requested_at | timestamptz nullable | Bila mohon batal dihantar |
| cancelled_at | timestamptz nullable | Untuk ukur FYP |
| cancelled_by | uuid nullable FK profiles.id | |
| created_at | timestamptz default now() | Untuk ukur masa booking dan approval |
| updated_at | timestamptz default now() | |

Status keseluruhan dikira dari approval_sections, lihat BR7 di PRD:

- Ada bahagian pending jadi pending
- Semua bahagian sudah diputuskan dan sekurang-kurangnya satu approved jadi approved
- Semua bahagian rejected jadi rejected
- Penolakan satu bahagian tidak menolak bahagian lain (PRD v2.1)

Cancelled dan completed ditetapkan oleh aliran batal dan pulangan, bukan oleh approval_sections.

## 6. approval_sections

Satu bahagian untuk bilik jika ada bilik, satu bahagian untuk equipment jika ada equipment. Tempahan campur ada 2 baris.

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| reservation_id | uuid not null FK reservations.id | |
| section_type | text not null | room atau equipment |
| status | text not null default pending | pending, approved, rejected |
| decided_by | uuid nullable FK profiles.id | Siapa buat keputusan. Null jika auto_rejected |
| decided_at | timestamptz nullable | Untuk Average Approval Time |
| rejection_reason | text nullable | Wajib jika rejected, ikut BR8 |
| decision_note | text nullable | Nota pilihan untuk approved |
| auto_rejected | boolean not null default false | PRD v2.33: ditolak sistem kerana tempahan tamat tanpa keputusan Admin. Tidak dikira dalam Average Approval Time |
| created_at | timestamptz default now() | |
| updated_at | timestamptz default now() | |

Constraint: unique(reservation_id, section_type). Satu tempahan tidak boleh ada dua section bilik. Bahagian diputuskan mesti ada decided_at, dan decided_by kecuali auto_rejected. auto_rejected hanya untuk status rejected tanpa decided_by (`20270102000200_data_integrity.sql`).

## 7. reservation_items

Butiran setiap resource dalam tempahan. Untuk pulangan equipment.

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| reservation_id | uuid not null FK reservations.id | |
| resource_type | text not null | room atau equipment |
| room_id | uuid nullable FK rooms.id | Wajib jika resource_type room |
| equipment_id | uuid nullable FK equipments.id | Wajib jika resource_type equipment |
| quantity | int not null default 1 | Bilik sentiasa 1. Equipment 1 hingga baki tersedia |
| return_status | text not null default not_required | not_required, pending, returned |
| returned_at | timestamptz nullable | |
| returned_confirmed_by | uuid nullable FK profiles.id | Hanya Admin |
| created_at | timestamptz default now() | |

Peraturan pulangan:

- Item bilik: return_status sentiasa not_required. Bilik tiada proses pulangan.
- Item equipment: return_status mula pending jika tempahan diluluskan. Bila Admin tekan Confirm Return, jadi returned.
- Bila semua item equipment returned dan tempahan sudah tamat, reservation status jadi completed.
- Tempahan bilik sahaja jadi completed bila masa tamat lepas.

## 8. waiting_list

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| user_id | uuid not null FK profiles.id | |
| resource_type | text not null | room atau equipment |
| room_id | uuid nullable FK rooms.id | |
| equipment_id | uuid nullable FK equipments.id | |
| desired_start_at | timestamptz not null | Slot diingini |
| desired_end_at | timestamptz not null | |
| desired_quantity | int not null default 1 | Untuk equipment |
| desired_title | text nullable | Tajuk cadangan untuk isi borang claim |
| status | text not null default waiting | waiting, notified, claimed, expired, left |
| notified_at | timestamptz nullable | |
| expires_at | timestamptz nullable | notified_at + 2 jam |
| claimed_at | timestamptz nullable | |
| created_at | timestamptz default now() | Asas FIFO |
| updated_at | timestamptz default now() | |

Constraint: slot sama tidak boleh disertai dua kali oleh pengguna sama selagi status waiting atau notified. Guna unique separa atau semakan di Server Action.

Kedudukan queue dikira ikut created_at dalam kumpulan resource + slot yang sama.

## 9. notifications

Notifikasi dalam sistem. Setiap baris juga dihantar ke emel penerima oleh server (outbox, PRD v2.23, migration 20261223000100_email_outbox.sql).

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| recipient_id | uuid not null FK profiles.id | |
| type | text not null | 7 jenis sahaja, lihat bawah (booking_updated, v2.24) |
| reservation_id | uuid nullable FK reservations.id | |
| waiting_list_id | uuid nullable FK waiting_list.id | |
| title_ms | text not null | |
| title_en | text not null | |
| message_ms | text not null | |
| message_en | text not null | |
| is_read | boolean not null default false | |
| created_at | timestamptz default now() | |
| emailed_at | timestamptz nullable | Masa emel berjaya dihantar. Null = belum (v2.23) |
| email_claimed_at | timestamptz nullable | Pegangan semasa menghantar, tamat selepas 5 minit (v2.23) |
| email_attempts | int not null default 0 | Cubaan hantar, berhenti selepas 3 (v2.23) |

Fungsi claim_email_outbox(p_limit) (security definer, service_role sahaja): ambil notifikasi 24 jam terakhir yang belum diemel, belum dipegang dan cubaan kurang 3, dengan `for update skip locked` supaya emel tidak dihantar dua kali.

7 jenis sahaja:

| Jenis | Penerima | Pencetus |
| --- | --- | --- |
| booking_submitted | Admin dan peminta | Tempahan baharu dihantar |
| booking_approved | Peminta | Satu bahagian diluluskan |
| booking_rejected | Peminta | Satu bahagian ditolak dengan sebab |
| booking_cancelled | Peminta | Tempahan dibatalkan |
| cancel_request | Admin | Staff mohon batal kurang 24 jam |
| waiting_list_available | Pengguna waiting list | Slot kosong, 2 jam untuk claim |
| booking_updated | Admin | Staff ubah tempahan pending (v2.24, fungsi update_reservation, migration 20261223000200_booking_edit.sql) |

## 10. activity_logs

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| actor_id | uuid not null FK profiles.id | Siapa buat |
| action | text not null | Contoh: booking_created, section_approved, section_rejected, booking_cancelled, cancel_requested, return_confirmed, resource_created |
| reservation_id | uuid nullable FK reservations.id | |
| section_id | uuid nullable FK approval_sections.id | |
| waiting_list_id | uuid nullable FK waiting_list.id | |
| details | jsonb nullable | Nota ringkas, sebab tolak, kuantiti |
| target_user_id | uuid nullable FK profiles.id | PRD v2.20. Pengguna sasaran untuk user_deactivated / user_reactivated |
| created_at | timestamptz default now() | |

Admin boleh lihat senarai ringkas. Staff tidak nampak log orang lain. PRD v2.26 menambah aksi maintenance_scheduled dan maintenance_ended (butiran dalam details).

## 10a. maintenance_schedules (PRD v2.26, FR8.6)

| Lajur | Jenis | Peraturan |
| --- | --- | --- |
| id | uuid PK default gen_random_uuid() | |
| resource_type | text not null, check in ('room','equipment') | |
| room_id | uuid nullable FK rooms.id | Wajib jika resource_type = room |
| equipment_id | uuid nullable FK equipments.id | Wajib jika resource_type = equipment (seluruh jenis, semua unit) |
| start_at | timestamptz not null | |
| end_at | timestamptz not null | end_at > start_at |
| reason | text not null | 1 hingga 500 aksara |
| status | text not null default scheduled | scheduled, in_progress, completed, cancelled |
| cancelled_bookings | int not null default 0 | Bilangan tempahan dibatalkan automatik |
| created_by | uuid not null FK profiles.id | Admin yang menjadualkan |
| ended_by | uuid nullable FK profiles.id | Admin yang batal / tamatkan awal |
| ended_at | timestamptz nullable | |
| created_at, updated_at | timestamptz default now() | |

RLS: Admin (is_admin) baca sahaja. Tulis hanya melalui fungsi schedule_maintenance dan end_maintenance (semakan rac_can_manage_resource_type: bilik room_admin, peralatan it_admin). Tempoh scheduled / in_progress dikira oleh check_room_conflict dan check_equipment_available (peralatan = 0 unit) dan dipapar oleh list_holdings (lajur is_maintenance). rac_apply_maintenance_schedules (dipanggil run_maintenance dan schedule_maintenance) tukar status: scheduled -> in_progress (sumber active / damaged -> maintenance), in_progress -> completed (sumber maintenance -> active jika tiada tempoh lain berjalan).

## 11. Fungsi dan Trigger Penting

### handle_new_user()

Trigger pada auth.users selepas insert. Cipta baris profiles dengan email dari new.email, full_name dari metadata atau bahagian sebelum @, role staff, language ms, theme light. Jika email bukan @rac.gov.my, jangan cipta profil dan sesi mesti ditamatkan di lapisan aplikasi.

### generate_reference_number()

Jana RAC-YYYY-XXXX. YYYY tahun semasa dari created_at. XXXX nombor urutan bermula 0001 untuk tahun itu, dengan pad 4 digit. Mesti unik dan selamat untuk panggilan serentak. Guna transaction dan lock atau sequence ikut tahun.

### check_room_conflict(p_room_id, p_start, p_end, p_exclude_reservation_id)

Pulangkan true jika wujud reservation_items bilik yang sama dengan reservation status dalam pending, approved, approval_sections bilik tempahan itu bukan rejected, dan overlap [mula, tamat). Formula overlap: start_at lebih kecil dari p_end DAN end_at lebih besar dari p_start. Guna [mula, tamat), jadi tempahan tamat tepat 10:00 dan mula 10:00 tidak dikira konflik.

### check_equipment_available(p_equipment_id, p_start, p_end, p_exclude_reservation_id)

Kira unit sudah ditempah: SUM quantity dari reservation_items equipment yang sama, reservation status aktif, approval_sections equipment tempahan itu bukan rejected, return_status bukan returned, dan overlap masa. Item dengan return_status pending yang end_at sudah lepas dianggap masih dipinjam (end dikira tiada had) sehingga Confirm Return (BR5, PRD v2.5). Baki = total_units tolak sudah ditempah. Pulangkan baki.

### recalculate_reservation_status(p_reservation_id)

Baca semua approval_sections untuk tempahan. Kira ikut BR7. Jangan ubah status jika reservation sudah cancelled atau completed.

### process_waiting_list(p_resource_type, p_room_id, p_equipment_id, p_start, p_end)

Cari entri waiting pertama untuk resource dan slot yang sepadan. Jika ada, ubah ke notified, set notified_at = now(), expires_at = now() + 2 jam, cipta notification waiting_list_available. Jika entri notified sudah lepas expires_at, tandakan expired dan proses orang seterusnya.

Semua fungsi di atas mesti dipanggil dari Server Action dalam transaction, bukan dari frontend.

### list_holdings(p_from, p_to) - Fasa 2

Senarai item yang memegang slot dalam [p_from, p_to), termasuk peralatan lewat dipulangkan (BR5 v2.5).
- Pegang slot bermaksud tempahan pending atau approved, dan bahagian resource itu bukan rejected.
- Satu sumber untuk kalendar, availability dan status semasa katalog.
- Ia security definer. Untuk tempahan orang lain, reservation_id, reference_number, title, requester_name dan requester_department dipulangkan null kecuali kepada Admin. Staff hanya nampak Reserved (FR6.4).

### create_reservations(p_booking jsonb) - Fasa 2

Cipta satu tempahan bagi setiap slot dalam satu transaction (FR3, FR3.8). Langkah:
- Semak peminta ialah Staff, tajuk, 1 hingga 10 slot, BR2, BR6, refreshment_provider hanya dengan bilik, dan satu baris bagi setiap peralatan.
- Kunci advisory bagi setiap bilik dan peralatan, ikut susunan tetap. Dua tempahan serentak untuk resource sama diproses satu demi satu (BR4, BR5).
- PRD v2.27 (fail `20261228000100_stakeholder_alignment.sql`): peminta mesti ada nombor telefon (RAC_PHONE_REQUIRED).
- Semak semua slot dahulu. BR2 gagal menolak semua. Slot yang bertindih (BR4, BR5) dilangkau dan direkod sebagai activity_logs booking_conflict (satu bagi setiap slot); slot lain dicipta (PRD v2.27). Kemudian cipta reservations, approval_sections, reservation_items, activity_logs dan notifikasi booking_submitted kepada peminta dan Admin bahagian berkenaan.
- Pulangan: `{ created: [{id, reference_number}], failed: [start_at] }`.
- Slot yang dicipta lebih dari satu berkongsi batch_id.
- Ralat: RAC_NOT_STAFF, RAC_PHONE_REQUIRED, RAC_INVALID, RAC_PAST, RAC_DURATION, RAC_NOT_ACTIVE, RAC_CONFLICT (semua slot bertindih).
- Bila RAC_CONFLICT, Server Action tulis activity_logs booking_conflict supaya Booking Conflict Rate dikira dari data sebenar (FR10.2).

### Fungsi aliran kerja - Fasa 3 dan 4

Fail `20261209000200_workflow_functions.sql`. Semua security definer, semak peranan sendiri, tulis activity_logs dan notifikasi dalam satu transaction.

| Fungsi | Siapa | Peraturan |
|---|---|---|
| decide_section(p_section_id, p_decision, p_reason) | Admin | FR9.1, BR7, BR8. Tolak tanpa sebab: RAC_REASON_REQUIRED. Tempahan yang sudah tamat: RAC_EXPIRED (PRD v2.33). Bahagian ditolak bebaskan slot kepada waiting list. Pulangkan status keseluruhan. |
| cancel_booking(p_reservation_id, p_reason) | Staff pemilik | BR9: lebih 24 jam sebelum mula (PRD v2.27). Jika tidak: RAC_MUST_REQUEST. |
| request_cancellation(p_reservation_id, p_reason) | Staff pemilik | BR9: sebab wajib, notifikasi cancel_request kepada semua Admin. |
| admin_cancel(p_reservation_id, p_reason) | Admin Bilik jika ada bilik, Admin IT jika ada equipment (v2.25) | FR9.2: sahkan permohonan atau batal tempahan aktif. Sebab ambil dari permohonan jika kosong. |
| confirm_return(p_item_id) | Admin | FR9.3: rekod pemulangan. Semua pulang dan tamat: completed. Proses waiting list peralatan. |
| join_waiting_list(p_start, p_end, p_resources) | Staff | FR5.1: satu entri bagi setiap resource, entri aktif sama tidak digandakan. |
| waiting_list_action(p_entry_id, p_action) | Staff pemilik | FR5.4, FR5.5: claim (notified dan belum tamat) atau leave. Leave semasa notified: orang seterusnya dimaklumkan. |
| my_waiting_list_positions() | Staff | Kedudukan FIFO entri sendiri tanpa dedahkan entri orang lain. |
| run_maintenance() | Sesiapa yang login | Proses malas: notified lepas 2 jam jadi expired dan orang seterusnya dimaklumkan (BR10). Tempahan pending yang sudah tamat: bahagian pending ditolak automatik (auto_rejected, sebab "Tamat masa tanpa keputusan Admin", notifikasi booking_rejected), bahagian approved kekal, status dikira semula ikut BR7 (PRD v2.33). Tempahan approved yang tamat tanpa peralatan belum pulang jadi completed (FR9.3, FR9.4). Dipanggil dari layout, paling kerap sekali seminit. |

Pembantu dalaman, tiada hak laksana untuk client: rac_notify, rac_release_reservation, rac_cancel_reservation.

Ralat tambahan: RAC_NOT_ADMIN, RAC_NO_ACCESS, RAC_REASON_REQUIRED, RAC_ALREADY_DECIDED, RAC_NOT_CANCELLABLE, RAC_MUST_REQUEST, RAC_ALREADY_RETURNED, RAC_NOT_CLAIMABLE, RAC_NOT_IN_QUEUE, RAC_OUTSIDE_HOURS (masa di luar 08:00 hingga 17:00), RAC_EXPIRED (keputusan selepas tempahan tamat), RAC_RESOURCE_IN_USE:<bilangan> (nyahaktif / padam resource yang masih digunakan).

### Fungsi bantuan (Fasa 1)

- is_admin(): true jika auth.uid() ada peranan room_admin atau it_admin yang aktif dalam profiles. Diguna oleh polisi RLS baca.
- is_room_admin(), is_it_admin() (v2.25): semakan ikut bahagian. decide_section ikut jenis bahagian, confirm_return dan set_user_active untuk it_admin, rac_can_admin_reservation(id) untuk admin_cancel, rac_admin_recipients(id) pilih Admin penerima notifikasi bahagian berkaitan.
- set_updated_at(): trigger kemas kini updated_at.
- set_reference_number(): trigger sebelum insert reservations, panggil generate_reference_number jika reference_number kosong.
- hook_restrict_rac_domain(event): Supabase Auth Hook Before User Created. Tolak emel bukan @rac.gov.my dengan http 403.

Nota pelaksanaan:

- generate_reference_number guna pg_advisory_xact_lock ikut tahun (waktu Asia/Kuala_Lumpur). Ia security definer supaya kiraan nampak semua tempahan.
- check_room_conflict, check_equipment_available dan process_waiting_list ialah security definer supaya Staff boleh semak slot tanpa baca butiran tempahan orang lain. Fungsi ini pulangkan boolean, nombor atau id sahaja.
- recalculate_reservation_status ialah security invoker dan hanya dipanggil oleh decide_section (security definer). Ia juga tukar return_status item equipment ke pending bila bahagian equipment diluluskan. Sejak `20270102000100_lock_direct_writes.sql`, client tiada hak laksana fungsi ini, process_waiting_list dan generate_reference_number.
- rac_within_office_hours(p_start, p_end) (`20270102000100_lock_direct_writes.sql`): benar jika mula >= 08:00 dan tamat <= 17:00 pada hari yang sama, waktu Asia/Kuala_Lumpur. create_reservations dan update_reservation tolak dengan RAC_OUTSIDE_HOURS (FR6.1, v2.22).
- process_waiting_list semak semula slot sebelum memaklumkan, dan tunggu jika masih ada entri notified yang belum tamat untuk slot bertindih.
- Pegangan waiting list (BR10, fail `20261214000300_waitlist_hold.sql`): entri notified atau claimed yang belum tamat (expires_at > now()) memegang slotnya. check_room_conflict dan check_equipment_available kira pegangan orang lain sebagai sibuk (pemanggil sendiri dikecualikan), jadi create_reservations tolak tempahan orang lain dengan RAC_CONFLICT. list_holdings papar pegangan sebagai Reserved tanpa butiran.
- set_user_active(p_user_id, p_active, p_reason) (PRD v2.20, fail `20261214000100_user_status.sql`): Admin sahaja, bukan akaun sendiri. Nyahaktif wajib sebab, batal tempahan pending / approved yang belum bermula melalui rac_cancel_reservation, tamatkan entri waiting list (left) dan serahkan giliran yang notified, tulis activity_logs user_deactivated. Aktif semula tulis user_reactivated.
- rac_block_inactive_user: trigger before insert pada reservations dan waiting_list, tolak pengguna tidak aktif (RAC_INACTIVE_USER). is_admin() hanya benar untuk Admin yang aktif.

## 12. Index

Buat index untuk prestasi:

- reservations(requester_id, created_at)
- reservations(start_at, end_at, status)
- reservation_items(room_id), reservation_items(equipment_id), reservation_items(reservation_id)
- approval_sections(reservation_id)
- waiting_list(user_id, status), waiting_list(room_id, equipment_id, status, created_at)
- notifications(recipient_id, is_read, created_at)
- activity_logs(reservation_id, created_at)
- rooms(status), equipments(status)

## 13. Row Level Security - Ringkasan

RLS ON untuk semua table. Pola asas:

- profiles: pengguna boleh baca profil sendiri. Admin boleh baca semua profil untuk papar nama peminta dan jabatan. Pengguna boleh kemas kini profil sendiri sahaja, kecuali role dan email yang tidak boleh diubah dari client.
- rooms, equipments: semua pengguna login boleh baca yang status bukan inactive untuk katalog. Insert dan update (termasuk soft delete): rooms oleh room_admin, equipments oleh it_admin (v2.25).
- reservations: peminta boleh baca tempahan sendiri. Admin boleh baca semua. Staff tidak boleh baca tempahan orang lain. Tiada insert, update atau delete dari client: semua tulisan melalui fungsi database (create_reservations, update_reservation, cancel_booking, request_cancellation, admin_cancel, decide_section).
- approval_sections, reservation_items: baca ikut akses reservation induk. Staff hanya nampak item tempahan sendiri. Admin nampak semua. Tiada tulisan dari client: keputusan melalui decide_section (ikut bahagian, v2.25), Confirm Return melalui confirm_return (it_admin sahaja).
- waiting_list: pengguna boleh baca entri sendiri sahaja, Admin baca untuk kiraan dashboard. Tulisan melalui join_waiting_list dan waiting_list_action sahaja.
- maintenance_schedules: tulisan melalui schedule_maintenance dan end_maintenance sahaja.
- notifications: recipient sahaja boleh baca dan tandakan baca. Tiada orang lain boleh baca.
- activity_logs: Admin sahaja baca. Client hanya boleh insert log booking_conflict miliknya sendiri tanpa rujukan tempahan (actions/bookings.ts, untuk Booking Conflict Rate). Log lain ditulis oleh fungsi database.

Semua polisi mesti guna auth.uid() dan semakan role dari profiles, bukan dari JWT sahaja.

Tambahan pelaksanaan (Fasa 1):

- anon tiada hak pada mana-mana table.
- Hak lajur: profiles hanya full_name, department, position, phone, language, theme boleh dikemas kini oleh pengguna. notifications hanya is_read.
- Tiada delete atau truncate dari client pada mana-mana table (`20270102000100_lock_direct_writes.sql`).
- rooms / equipments (PRD v2.33, `20270102000200_data_integrity.sql`): trigger rac_block_resource_deactivation tolak tukar status ke inactive atau padam jika rac_resource_in_use(type, id) > 0, iaitu tempahan pending / approved yang belum tamat dengan bahagian jenis itu tidak ditolak, atau peralatan belum dipulangkan. Ralat RAC_RESOURCE_IN_USE:<bilangan>.
- Hanya rooms dan equipments (Admin ikut bahagian), profiles dan notifications (lajur di atas) dan activity_logs (booking_conflict) boleh ditulis terus oleh client. service_role kekal hak penuh untuk skrip dev:accounts.
- Kekangan database: BR2 (tempoh), BR3 (unique index satu bilik), BR8 (sebab tolak), refreshment_provider, satu entri aktif waiting list bagi setiap pengguna dan slot.
- Fail SQL: supabase/migrations/ (skema, fungsi, RLS) dan supabase/seed.sql. Langkah pasang dalam supabase/SETUP.md.

## 14. Seed Data

Seed mesti idempotent. Jalankan sekali sahaja. Jika seed sudah wujud, jangan cipta pendua.

- 10 bilik ikut Section 3.
- 5 equipment ikut Section 4.
- Tiada seed pengguna, tiada seed tempahan demo, tiada akaun demo.
- Pengecualian (PRD v2.12, v2.18): 3 akaun demo dan tempahan dummy dicipta oleh scripts/dev/test-accounts.mjs, bukan oleh seed.sql. Dipadam dengan npm run dev:accounts reset dalam Fasa 6.

## 15. Peraturan Data Yang Mesti Dikuatkuasa di Database atau Server

- BR2: tempoh 30 minit hingga 8 jam, tidak boleh mula pada masa lepas.
- BR3: paling banyak 1 bilik, sekurang kurangnya 1 resource.
- BR4: bilik tidak boleh overlap untuk status aktif.
- BR5: kuantiti equipment tidak melebihi baki.
- BR6: resource bukan active tidak boleh ditempah.
- BR8: reject wajib ada sebab.
- BR9: batal ikut peraturan 24 jam (PRD v2.27).
- BR10: FIFO waiting list.
