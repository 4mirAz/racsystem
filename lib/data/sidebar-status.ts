import "server-only";

import { ACTIVE_BOOKING_STATUSES, managedResourceType } from "@/lib/constants";
import { addDays, localToInstant, toLocalDate } from "@/lib/datetime";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

import { listCatalog } from "./resources";

// Kiraan untuk sidebar (DESIGN_SYSTEM Seksyen 18): badge tindakan dan seksyen Status Hari Ini.
// Query kiraan ringan sahaja (head + count), bukan loadSnapshot, kerana sidebar dimuat di setiap halaman.
// RLS sedia ada menentukan baris: Staff hanya kira tempahan dan waiting list sendiri.
export type SidebarStatus = {
  roomsFree: number; // bilik active yang tiada tempahan sekarang
  roomsInUse: number;
  roomsTotal: number; // bilik bukan inactive
  todayBookings: number; // Admin: semua tempahan aktif hari ini. Staff: tempahan sendiri.
  pendingApprovals: number | null; // Admin sahaja, bahagian sendiri (sama dengan /admin/approvals)
  waitingOffers: number | null; // Staff sahaja: tawaran notified yang belum tamat
};

export async function getSidebarStatus(user: Profile, now: Date): Promise<SidebarStatus | null> {
  try {
    const managedType = managedResourceType(user.role);
    const [catalog, todayBookings, pendingApprovals, waitingOffers] = await Promise.all([
      listCatalog(now),
      countTodayBookings(user, now),
      managedType ? countPendingSections(managedType) : Promise.resolve(null),
      managedType ? Promise.resolve(null) : countWaitingOffers(user, now),
    ]);
    const rooms = catalog.rooms;

    return {
      roomsFree: rooms.filter((room) => room.status === "active" && !room.isBusyNow).length,
      roomsInUse: rooms.filter((room) => room.isBusyNow).length,
      roomsTotal: rooms.length,
      todayBookings,
      pendingApprovals,
      waitingOffers,
    };
  } catch {
    // Sidebar tidak boleh menjatuhkan halaman. Tanpa data, seksyen dan badge disembunyikan.
    return null;
  }
}

async function countTodayBookings(user: Profile, now: Date): Promise<number> {
  const supabase = await createClient();
  const today = toLocalDate(now);
  let query = supabase
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .in("status", [...ACTIVE_BOOKING_STATUSES])
    .gte("start_at", localToInstant(today, 0).toISOString())
    .lt("start_at", localToInstant(addDays(today, 1), 0).toISOString());
  if (user.role === "staff") {
    query = query.eq("requester_id", user.id);
  }
  const { count, error } = await query;
  if (error) throw new Error(`count today bookings failed: ${error.code}`);
  return count ?? 0;
}

// Sama dengan getAdminDashboard: bahagian pending bagi jenis Admin, tempahan masih aktif
async function countPendingSections(sectionType: "room" | "equipment"): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("approval_sections")
    .select("id, reservations!inner(status)", { count: "exact", head: true })
    .eq("status", "pending")
    .eq("section_type", sectionType)
    .in("reservations.status", [...ACTIVE_BOOKING_STATUSES]);
  if (error) throw new Error(`count pending sections failed: ${error.code}`);
  return count ?? 0;
}

async function countWaitingOffers(user: Profile, now: Date): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("waiting_list")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("status", "notified")
    .gt("expires_at", now.toISOString());
  if (error) throw new Error(`count waiting offers failed: ${error.code}`);
  return count ?? 0;
}
