import "server-only";

import { addDays, localToInstant, toLocalDate } from "@/lib/datetime";
import type { BookingStatus, ResourceStatus } from "@/lib/constants";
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

export type RoomBoardRow = {
  id: string;
  code: string;
  name: string;
  capacity: number;
  facilities: string[];
  state: "free" | "in_use" | "maintenance";
  until: string | null; // tamat penggunaan semasa
  nextStart: string | null; // tempahan seterusnya hari ini
};

export type EquipmentBoardRow = {
  id: string;
  name: string;
  total: number;
  available: number;
  overdue: number;
  status: ResourceStatus;
};

export type DashboardToday = Awaited<ReturnType<typeof getAdminDashboard>> & {
  todayList: DashboardBookingRow[];
  pendingList: DashboardBookingRow[];
  rooms: RoomBoardRow[] | null; // Admin Bilik
  equipments: EquipmentBoardRow[] | null; // Admin IT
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

  const rooms =
    managedType === "room"
      ? snapshot.rooms
          .filter((room) => room.status !== "inactive")
          .map((room): RoomBoardRow => {
            const own = holdings.filter((holding) => holding.roomId === room.id);
            const current = own.find(coversNow);
            const next = own
              .filter((holding) => !holding.isMaintenance && new Date(holding.startAt).getTime() > nowMs)
              .sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
            const isMaintenance = room.status !== "active" || current?.isMaintenance === true;
            return {
              id: room.id,
              code: room.code,
              name: room.name,
              capacity: room.capacity,
              facilities: room.facilities,
              state: isMaintenance ? "maintenance" : current ? "in_use" : "free",
              until: !isMaintenance && current ? current.endAt : null,
              nextStart: next?.startAt ?? null,
            };
          })
      : null;

  const equipments =
    managedType === "equipment"
      ? snapshot.equipments
          .filter((item) => item.status !== "inactive")
          .map((item): EquipmentBoardRow => {
            const held = holdings.filter(
              (holding) => holding.equipmentId === item.id && holding.returnStatus !== "returned" && coversNow(holding),
            );
            const heldUnits = held.reduce((sum, holding) => sum + holding.quantity, 0);
            return {
              id: item.id,
              name: item.name,
              total: item.total_units,
              available: Math.max(0, item.total_units - heldUnits),
              overdue: held
                .filter((holding) => isOverdueLoan(holding, now))
                .reduce((sum, holding) => sum + holding.quantity, 0),
              status: item.status,
            };
          })
      : null;

  return { ...summary, todayList, pendingList, rooms, equipments };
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
