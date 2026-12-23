import "server-only";

import { toLocalDate } from "@/lib/datetime";
import type { ResourceType } from "@/lib/types";

import { isActiveBooking } from "./bookings";
import { loadSnapshot } from "./snapshot";
import { countActiveWaitingList } from "./waiting-list";

// FR11.2: ringkasan hari ini untuk halaman Laporan. Laporan digabung untuk kedua-dua Admin, tetapi
// Approval queue hanya kira bahagian Admin itu supaya sama dengan /admin/approvals (PRD v2.25).
export async function getAdminDashboard(now: Date, managedType: ResourceType | null) {
  const { reservations, sections, rooms, equipments } = await loadSnapshot();
  const today = toLocalDate(now);
  const pendingIds = new Set(
    sections
      .filter(
        (section) =>
          section.status === "pending" && section.section_type === managedType,
      )
      .map((section) => section.reservation_id),
  );

  return {
    pendingApprovals: reservations.filter(
      (reservation) =>
        isActiveBooking(reservation.status) && pendingIds.has(reservation.id),
    ).length,
    todayBookings: reservations.filter(
      (reservation) =>
        isActiveBooking(reservation.status) &&
        toLocalDate(new Date(reservation.start_at)) === today,
    ).length,
    maintenanceResources: [
      ...rooms.filter(
        (room) => room.status === "maintenance" || room.status === "damaged",
      ).map((room) => ({
        id: room.id,
        label: room.code,
        status: room.status,
      })),
      ...equipments.filter(
        (item) => item.status === "maintenance" || item.status === "damaged",
      ).map((item) => ({
        id: item.id,
        label: item.name,
        status: item.status,
      })),
    ],
    activeWaitingList: await countActiveWaitingList(now),
  };
}
