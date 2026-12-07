// Akaun ujian DEVELOPMENT sahaja (PRD v2.12). Dibuang dalam Fasa 6 bersama `npm run dev:accounts reset`.
// Pemilik projek tiada emel @rac.gov.my sebenar, jadi skrip ini cipta akaun ujian dalam domain itu
// dan jana pautan log masuk sekali guna. Tiada kata laluan. Perlukan SUPABASE_SERVICE_ROLE_KEY dalam .env.local.
//
//   npm run dev:accounts create           cipta 3 akaun ujian + tempahan dummy (selamat diulang)
//   npm run dev:accounts login <akaun>    pautan log masuk sekali guna: staf1, staf2 atau admin
//   npm run dev:accounts reset            padam semua akaun dan data ujian

import { createClient } from "@supabase/supabase-js";

const SITE_URL = "http://localhost:3000";

const ACCOUNTS = {
  staf1: { email: "ujian.staf1@rac.gov.my", fullName: "Staf Ujian Satu", role: "staff" },
  staf2: { email: "ujian.staf2@rac.gov.my", fullName: "Staf Ujian Dua", role: "staff" },
  admin: { email: "ujian.admin@rac.gov.my", fullName: "Admin Ujian", role: "admin" },
};

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  fail("Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY dalam .env.local dahulu.");
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const [command, accountKey] = process.argv.slice(2);
if (command === "create") await create();
else if (command === "login") await login(accountKey);
else if (command === "reset") await reset();
else fail("Arahan: create | login <staf1|staf2|admin> | reset");

// ---------------------------------------------------------------------------

async function create() {
  const ids = {};
  for (const [key, account] of Object.entries(ACCOUNTS)) {
    ids[key] = (await findUserId(account.email)) ?? (await createUser(account));
    // Profil dicipta oleh trigger handle_new_user sebagai staff. Admin ditetapkan di database (BR1).
    const { error } = await supabase
      .from("profiles")
      .update({ role: account.role, department: "Ujian Sistem" })
      .eq("id", ids[key]);
    check(error, `kemas kini profil ${account.email}`);
    console.log(`Akaun: ${account.email} (${account.role})`);
  }

  const testIds = Object.values(ids);
  const { count } = await supabase
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .in("requester_id", testIds);
  if (count) {
    console.log(`Tempahan dummy sudah ada (${count}). Guna reset untuk mula semula.`);
    return;
  }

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
    ["staf2", "Rakaman Video Korporat", -1, "09:00", "12:00", null, [["Kamera", 1]], "overdue"],
  ];

  for (const [who, title, dayOffset, start, end, roomCode, items, outcome] of plan) {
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
            decided_by: decided ? ids.admin : null,
            decided_at: decided ? new Date().toISOString() : null,
            rejection_reason: outcome === "rejected" ? "Bilik digunakan untuk lawatan rasmi." : null,
          })),
        )
      ).error,
      `bahagian kelulusan ${title}`,
    );

    const rows = [];
    if (roomCode) rows.push({ reservation_id: reservation.id, resource_type: "room", room_id: rooms[roomCode] });
    for (const [name, quantity] of items) {
      rows.push({
        reservation_id: reservation.id,
        resource_type: "equipment",
        equipment_id: equipments[name],
        quantity,
        return_status: outcome === "completed" ? "returned" : "not_required",
        returned_at: outcome === "completed" ? new Date().toISOString() : null,
        returned_confirmed_by: outcome === "completed" ? ids.admin : null,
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

  // Waiting list: Staf Ujian Dua tunggu slot BM-06 yang sudah diluluskan untuk Staf Ujian Satu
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
  console.log("Waiting list: Staf Ujian Dua untuk BM-06");
}

async function login(key) {
  const account = ACCOUNTS[key];
  if (!account) fail("Pilih akaun: staf1, staf2 atau admin");
  if (!(await findUserId(account.email))) fail("Akaun belum wujud. Jalankan create dahulu.");

  const { data, error } = await supabase.auth.admin.generateLink({
    type: "magiclink",
    email: account.email,
  });
  check(error, "jana pautan");
  const link = new URL("/auth/callback", SITE_URL);
  link.searchParams.set("token_hash", data.properties.hashed_token);
  link.searchParams.set("type", "magiclink");
  console.log(`\nBuka pautan ini dalam pelayar (sekali guna, tamat dalam 1 jam):\n\n${link}\n`);
}

async function reset() {
  const ids = [];
  for (const account of Object.values(ACCOUNTS)) {
    const id = await findUserId(account.email);
    if (id) ids.push(id);
  }
  if (!ids.length) {
    console.log("Tiada akaun ujian.");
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
  console.log(`Dipadam: ${ids.length} akaun ujian, ${reservationIds.length} tempahan.`);
}

// ---------------------------------------------------------------------------

async function findUserId(email) {
  const { data, error } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  check(error, "cari profil");
  return data?.id ?? null;
}

async function createUser(account) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: account.email,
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

function check(error, label) {
  if (error) fail(`${label}: ${error.message}`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
