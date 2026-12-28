import "server-only";

import { addDays, localToInstant, toLocalDate } from "@/lib/datetime";
import type { BookingStatus } from "@/lib/constants";
import type { ResourceType } from "@/lib/types";

import { isActiveBooking } from "./bookings";
import { heldInterval, isOverdueLoan, listHoldings } from "./holding";
import { itemLabel, profileSummary } from "./lookups";
import { loadSnapshot, type Snapshot } from "./snapshot";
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

// ---------------------------------------------------------------------------
// Dashboard glass (PRD v2.28, FR11.2): senarai hari ini, kelulusan menunggu dan status sumber.
// Semua dari snapshot yang sudah dimuat (tiada N+1) + satu list_holdings untuk keadaan "sekarang".

const PENDING_PREVIEW = 5;

export type DashboardBookingRow = {
  id: string;
  reference: string;
  title: string;
  requesterName: string;
  department: string | null;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  resources: string;
};

// Graf donut Dashboard (PRD v2.29): bilangan bilik ikut keadaan sekarang
export type RoomStateCounts = { free: number; inUse: number; maintenance: number };

// Unit peralatan sekarang: tersedia, dipinjam dalam tempoh, lewat dipulangkan, dalam penyelenggaraan
export type UnitStateCounts = { available: number; onLoan: number; overdue: number; maintenance: number };

export type DashboardToday = Awaited<ReturnType<typeof getAdminDashboard>> & {
  todayList: DashboardBookingRow[];
  pendingList: DashboardBookingRow[];
  roomStates: RoomStateCounts | null; // Admin Bilik
  unitStates: UnitStateCounts | null; // Admin IT
};

export async function getDashboardToday(now: Date, managedType: ResourceType | null): Promise<DashboardToday> {
  const today = toLocalDate(now);
  const [summary, snapshot, holdings] = await Promise.all([
    getAdminDashboard(now, managedType),
    loadSnapshot(),
    listHoldings(now, localToInstant(addDays(today, 1), 0)),
  ]);
  const nowMs = now.getTime();
  const coversNow = (holding: (typeof holdings)[number]) => {
    const { start, end } = heldInterval(holding, now);
    return start <= nowMs && end > nowMs;
  };

  const pendingIds = new Set(
    snapshot.sections
      .filter((section) => section.status === "pending" && section.section_type === managedType)
      .map((section) => section.reservation_id),
  );
  const active = snapshot.reservations.filter((reservation) => isActiveBooking(reservation.status));

  const todayList = active
    .filter((reservation) => toLocalDate(new Date(reservation.start_at)) === today)
    .sort((a, b) => a.start_at.localeCompare(b.start_at))
    .map((reservation) => toRow(reservation, snapshot));
  // Sama dengan /admin/approvals: paling lama dahulu
  const pendingList = active
    .filter((reservation) => pendingIds.has(reservation.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .slice(0, PENDING_PREVIEW)
    .map((reservation) => toRow(reservation, snapshot));

  let roomStates: RoomStateCounts | null = null;
  if (managedType === "room") {
    roomStates = { free: 0, inUse: 0, maintenance: 0 };
    for (const room of snapshot.rooms) {
      if (room.status === "inactive") continue;
      const current = holdings.find((holding) => holding.roomId === room.id && coversNow(holding));
      if (room.status !== "active" || current?.isMaintenance) roomStates.maintenance += 1;
      else if (current) roomStates.inUse += 1;
      else roomStates.free += 1;
    }
  }

  let unitStates: UnitStateCounts | null = null;
  if (managedType === "equipment") {
    unitStates = { available: 0, onLoan: 0, overdue: 0, maintenance: 0 };
    for (const item of snapshot.equipments) {
      if (item.status === "inactive") continue;
      if (item.status !== "active") {
        unitStates.maintenance += item.total_units;
        continue;
      }
      const held = holdings.filter(
        (holding) => holding.equipmentId === item.id && holding.returnStatus !== "returned" && coversNow(holding),
      );
      const overdue = held.filter((holding) => isOverdueLoan(holding, now)).reduce((sum, h) => sum + h.quantity, 0);
      const heldUnits = Math.min(item.total_units, held.reduce((sum, h) => sum + h.quantity, 0));
      unitStates.overdue += Math.min(overdue, heldUnits);
      unitStates.onLoan += heldUnits - Math.min(overdue, heldUnits);
      unitStates.available += item.total_units - heldUnits;
    }
  }

  return { ...summary, todayList, pendingList, roomStates, unitStates };
}

function toRow(reservation: Snapshot["reservations"][number], snapshot: Snapshot): DashboardBookingRow {
  const requester = profileSummary(reservation.requester_id, snapshot);
  return {
    id: reservation.id,
    reference: reservation.reference_number,
    title: reservation.title,
    requesterName: requester.name,
    department: requester.department,
    startAt: reservation.start_at,
    endAt: reservation.end_at,
    status: reservation.status,
    resources: snapshot.items
      .filter((item) => item.reservation_id === reservation.id)
      .map((item) =>
        item.resource_type === "equipment" ? `${itemLabel(item, snapshot)} x${item.quantity}` : itemLabel(item, snapshot),
      )
      .join(", "),
  };
}
