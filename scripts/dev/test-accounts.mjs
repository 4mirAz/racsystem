// Akaun demo (PRD v2.12, v2.18, v2.25): Admin Bilik, Admin IT dan 2 Staff dengan kata laluan rawak.
// Kata laluan tidak ditulis dalam kod: skrip simpan senarai akaun dalam DEMO_ACCOUNTS di .env.local,
// dan /login papar senarai itu. Perlukan SUPABASE_SERVICE_ROLE_KEY dalam .env.local.
//
//   npm run dev:accounts create   cipta atau kemas kini 4 akaun + tempahan dummy, kata laluan baharu setiap kali.
//                                 Tempahan contoh yang sudah ada tidak digandakan atau dipadam.
//   npm run dev:accounts reset    padam semua akaun dan data demo, kosongkan DEMO_ACCOUNTS

import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

const ENV_FILE = ".env.local";

const ACCOUNTS = {
  roomAdmin: { email: "adminbilik.demo@rac.gov.my", fullName: "Admin Bilik Demo", role: "room_admin", position: "Pentadbir Bilik Mesyuarat" },
  itAdmin: { email: "adminit.demo@rac.gov.my", fullName: "Admin IT Demo", role: "it_admin", position: "Pegawai Teknologi Maklumat" },
  staf1: { email: "staf1.demo@rac.gov.my", fullName: "Staf Demo Satu", role: "staff", position: "Eksekutif" },
  staf2: { email: "staf2.demo@rac.gov.my", fullName: "Staf Demo Dua", role: "staff", position: "Pembantu Tadbir" },
};
// Akaun demo versi lama (sebelum PRD v2.25), dipadam oleh reset
const LEGACY_EMAILS = ["admin.demo@rac.gov.my"];

process.loadEnvFile(ENV_FILE);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  fail("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY dalam .env.local dahulu.");
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const [command] = process.argv.slice(2);
if (command === "create") await create();
else if (command === "reset") await reset();
else fail("Arahan: create | reset");

// ---------------------------------------------------------------------------

async function create() {
  const ids = {};
  const demoAccounts = [];
  for (const [key, account] of Object.entries(ACCOUNTS)) {
    // Kata laluan rawak baharu setiap kali, supaya kata laluan lama tidak boleh dipakai lagi
    const password = randomBytes(12).toString("base64url");
    const existingId = await findUserId(account.email);
    ids[key] = existingId ?? (await createUser(account, password));
    if (existingId) {
      check((await supabase.auth.admin.updateUserById(existingId, { password })).error, `kata laluan ${account.email}`);
    }
    demoAccounts.push({ role: account.role, email: account.email, password });
    // Profil dicipta oleh trigger handle_new_user sebagai staff. Admin ditetapkan di database (BR1).
    // Jawatan dan telefon wajib sebelum menempah (PRD v2.27); nombor contoh, bukan nombor sebenar.
    const { error } = await supabase
      .from("profiles")
      .update({ role: account.role, department: "Demo Sistem", position: account.position, phone: "03-1234 5678" })
      .eq("id", ids[key]);
    check(error, `kemas kini profil ${account.email}`);
    console.log(`Akaun: ${account.email} (${account.role})`);
  }
  writeDemoAccounts(JSON.stringify(demoAccounts));
  console.log(`Kata laluan disimpan dalam DEMO_ACCOUNTS di ${ENV_FILE}. Restart Buka-Sistem.bat untuk papar di /login.`);

  await seedBookings(ids);
}

async function seedBookings(ids) {
  const rooms = await lookup("rooms", "code");
  const equipments = await lookup("equipments", "name");

  // [peminta, tajuk, hari dari hari ini, mula, tamat, bilik, [[equipment, kuantiti]], keputusan]
  // keputusan: pending | approved | rejected | cancelled | completed | overdue
  const plan = [
    ["staf1", "Mesyuarat Unit Kewangan", 1, "09:00", "11:00", "BM-03", [], "pending"],
    ["staf1", "Taklimat Projek Landasan", 2, "14:00", "16:00", "BM-06", [["Projector", 1]], "approved"],
    ["staf2", "Mesyuarat Mingguan Pentadbiran", 1, "10:00", "11:00", "BM-01", [], "approved"],
    ["staf2", "Latihan Dalaman", 1, "09:00", "17:00", null, [["Laptop", 2]], "pending"],
    ["staf1", "Bengkel Perancangan Strategik", 3, "09:00", "13:00", "BM-08", [], "rejected"],
    ["staf2", "Sesi Temu Duga", 2, "10:00", "12:00", "BM-04", [], "cancelled"],
    ["staf1", "Mesyuarat Jawatankuasa Keselamatan", -2, "14:00", "15:30", "BM-02", [], "completed"],
    ["staf2", "Rakaman Video Korporat", -1, "09:00", "12:00", null, [["Camera", 1]], "overdue"],
  ];

  // Tempahan contoh yang sudah ada (peminta + tajuk) dilangkau: create kali kedua tidak menggandakan
  // atau memadam tempahan, dan create yang terhenti separuh jalan boleh disambung semula.
  const { data: existingRows, error: existingError } = await supabase
    .from("reservations")
    .select("requester_id, title")
    .in("requester_id", Object.values(ids));
  check(existingError, "baca tempahan sedia ada");
  const existing = new Set((existingRows ?? []).map((row) => `${row.requester_id}|${row.title}`));
  let skipped = 0;

  for (const [who, title, dayOffset, start, end, roomCode, items, outcome] of plan) {
    if (existing.has(`${ids[who]}|${title}`)) {
      skipped += 1;
      continue;
    }
    const date = malaysiaDate(dayOffset);
    const { data: reservation, error } = await supabase
      .from("reservations")
      .insert({
        requester_id: ids[who],
        title,
        start_at: `${date}T${start}:00+08:00`,
        end_at: `${date}T${end}:00+08:00`,
        refreshment_provider: roomCode && outcome === "approved" ? "admin_unit" : null,
      })
      .select("id, reference_number")
      .single();
    check(error, `tempahan ${title}`);

    const sections = [];
    if (roomCode) sections.push("room");
    if (items.length) sections.push("equipment");
    const decided = !["pending", "cancelled"].includes(outcome);
    const sectionStatus = outcome === "rejected" ? "rejected" : decided ? "approved" : "pending";
    check(
      (
        await supabase.from("approval_sections").insert(
          sections.map((sectionType) => ({
            reservation_id: reservation.id,
            section_type: sectionType,
            status: sectionStatus,
            decided_by: decided ? (sectionType === "room" ? ids.roomAdmin : ids.itAdmin) : null,
            decided_at: decided ? new Date().toISOString() : null,
            rejection_reason: outcome === "rejected" ? "Bilik digunakan untuk lawatan rasmi." : null,
          })),
        )
      ).error,
      `bahagian kelulusan ${title}`,
    );

    const rows = [];
    // Insert berbilang baris guna gabungan semua lajur, jadi setiap baris mesti ada lajur yang sama
    if (roomCode) {
      rows.push({
        reservation_id: reservation.id,
        resource_type: "room",
        room_id: rooms[roomCode],
        quantity: 1,
        return_status: "not_required",
        returned_at: null,
        returned_confirmed_by: null,
      });
    }
    for (const [name, quantity] of items) {
      rows.push({
        reservation_id: reservation.id,
        resource_type: "equipment",
        equipment_id: equipments[name],
        quantity,
        return_status: outcome === "completed" ? "returned" : "not_required",
        returned_at: outcome === "completed" ? new Date().toISOString() : null,
        returned_confirmed_by: outcome === "completed" ? ids.itAdmin : null,
      });
    }
    check((await supabase.from("reservation_items").insert(rows)).error, `item ${title}`);

    if (decided) {
      // Status keseluruhan ikut BR7, dan item equipment jadi pending pulangan
      check(
        (await supabase.rpc("recalculate_reservation_status", { p_reservation_id: reservation.id })).error,
        `status ${title}`,
      );
    }
    if (outcome === "cancelled") {
      check(
        (
          await supabase
            .from("reservations")
            .update({
              status: "cancelled",
              cancelled_at: new Date().toISOString(),
              cancelled_by: ids[who],
              cancel_reason: "Calon menarik diri.",
            })
            .eq("id", reservation.id)
        ).error,
        `batal ${title}`,
      );
    }
    if (outcome === "completed") {
      check(
        (await supabase.from("reservations").update({ status: "completed" }).eq("id", reservation.id)).error,
        `selesai ${title}`,
      );
    }
    console.log(`Tempahan: ${reservation.reference_number} ${title} (${outcome})`);
  }

  if (skipped) console.log(`Tempahan contoh sudah ada: ${skipped} dilangkau.`);

  // Waiting list: Staf Demo Dua tunggu slot BM-06 yang sudah diluluskan untuk Staf Demo Satu
  const { count: waitingCount, error: waitingError } = await supabase
    .from("waiting_list")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ids.staf2)
    .eq("desired_title", "Mesyuarat Penyelarasan");
  check(waitingError, "baca waiting list");
  if (waitingCount) return;
  const date = malaysiaDate(2);
  check(
    (
      await supabase.from("waiting_list").insert({
        user_id: ids.staf2,
        resource_type: "room",
        room_id: rooms["BM-06"],
        desired_start_at: `${date}T14:00:00+08:00`,
        desired_end_at: `${date}T15:00:00+08:00`,
        desired_title: "Mesyuarat Penyelarasan",
      })
    ).error,
    "waiting list",
  );
  console.log("Waiting list: Staf Demo Dua untuk BM-06");
}

async function reset() {
  const ids = [];
  for (const email of [...Object.values(ACCOUNTS).map((account) => account.email), ...LEGACY_EMAILS]) {
    const id = await findUserId(email);
    if (id) ids.push(id);
  }
  if (!ids.length) {
    console.log("Tiada akaun demo.");
    return;
  }

  const { data: reservations } = await supabase.from("reservations").select("id").in("requester_id", ids);
  const reservationIds = (reservations ?? []).map((row) => row.id);
  // Tertib ikut foreign key: anak dahulu
  check((await supabase.from("notifications").delete().in("recipient_id", ids)).error, "padam notifikasi");
  check((await supabase.from("activity_logs").delete().in("actor_id", ids)).error, "padam log");
  check((await supabase.from("waiting_list").delete().in("user_id", ids)).error, "padam waiting list");
  if (reservationIds.length) {
    check((await supabase.from("reservations").delete().in("id", reservationIds)).error, "padam tempahan");
  }
  for (const id of ids) {
    check((await supabase.auth.admin.deleteUser(id)).error, "padam akaun");
  }
  writeDemoAccounts("");
  console.log(`Dipadam: ${ids.length} akaun demo, ${reservationIds.length} tempahan.`);
}

// ---------------------------------------------------------------------------

async function findUserId(email) {
  const { data, error } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  check(error, "cari profil");
  return data?.id ?? null;
}

async function createUser(account, password) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: account.email,
    password,
    email_confirm: true,
    user_metadata: { full_name: account.fullName },
  });
  check(error, `cipta ${account.email}`);
  return data.user.id;
}

async function lookup(table, keyColumn) {
  const { data, error } = await supabase.from(table).select(`id, ${keyColumn}`);
  check(error, `baca ${table}`);
  if (!data?.length) fail(`Table ${table} kosong. Jalankan supabase/seed.sql dahulu.`);
  return Object.fromEntries(data.map((row) => [row[keyColumn], row.id]));
}

function malaysiaDate(dayOffset) {
  const date = new Date(Date.now() + dayOffset * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(date);
}

// Tulis atau ganti baris DEMO_ACCOUNTS dalam .env.local. Nilai JSON dibalut petikan tunggal.
function writeDemoAccounts(value) {
  const line = `DEMO_ACCOUNTS=${value ? `'${value}'` : ""}`;
  const content = readFileSync(ENV_FILE, "utf8");
  const next = /^DEMO_ACCOUNTS=.*$/m.test(content)
    ? content.replace(/^DEMO_ACCOUNTS=.*$/m, line)
    : `${content.replace(/\n?$/, "\n")}${line}\n`;
  writeFileSync(ENV_FILE, next);
}

function check(error, label) {
  if (error) fail(`${label}: ${error.message}`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
