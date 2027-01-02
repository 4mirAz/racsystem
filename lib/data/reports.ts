import "server-only";

import { z } from "zod";

import {
  BOOKING_STATUSES,
  type BookingStatus,
  CALENDAR_END_HOUR,
  CALENDAR_START_HOUR,
  MAINTENANCE_STATUSES, type MaintenanceStatus, type ResourceStatus } from "@/lib/constants";
import { toLocalDate, toLocalMinutes } from "@/lib/datetime";
import {
  periodMonths,
  type ReportPeriod,
  trendMonths,
} from "@/lib/report-period";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import type { Reservation, ResourceRef, ResourceType } from "@/lib/types";

import { itemLabel, profileSummary } from "./lookups";
import { loadSnapshot } from "./snapshot";

// UC10: panggil hanya selepas semakan Admin (FR10.4). Supabase: RLS beri Admin semua baris.

export type ReportFilters = {
  period: ReportPeriod;
  resource: ResourceRef | null;
};

export type ReportRow = {
  reference: string;
  title: string;
  requester: string;
  department: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  resources: string;
  createdAt: string;
};

// PRD v2.27 (PQ10): penggunaan setiap bilik dan peralatan, termasuk yang tidak digunakan
export type ResourceUsageRow = {
  type: ResourceType;
  id: string;
  label: string;
  status: ResourceStatus;
  bookings: number; // tempahan bukan batal / tolak yang bermula dalam tempoh
  hours: number; // jumlah jam ditempah
  units: number; // peralatan: jumlah unit dipinjam; bilik: 0
  maintenanceCount: number; // jadual penyelenggaraan (bukan batal) yang bermula dalam tempoh
  maintenanceHours: number;
};

// PRD v2.27 (PQ25): rekod pinjaman dan pemulangan peralatan yang diluluskan
export const LOAN_STATES = ["outstanding", "overdue", "returned", "returned_late"] as const;
export type LoanState = (typeof LOAN_STATES)[number];
export type LoanRow = {
  reference: string;
  borrower: string;
  department: string;
  phone: string;
  equipment: string;
  quantity: number;
  startAt: string;
  dueAt: string;
  returnedAt: string | null;
  state: LoanState;
  confirmedBy: string;
};

// PRD v2.27 (PQ10): senarai jadual penyelenggaraan dalam tempoh
export type MaintenanceRow = {
  label: string;
  type: ResourceType;
  startAt: string;
  endAt: string;
  reason: string;
  status: MaintenanceStatus;
  cancelledBookings: number;
  createdBy: string;
};

// PRD v2.32 (FR10.2): carta trend dipecah ikut status tempahan
export type TrendPoint = {
  month: string;
  count: number;
  byStatus: Record<BookingStatus, number>;
};

// PRD v2.32: purata masa kelulusan dan kadar konflik setiap bulan (cara kiraan sama dengan penunjuk)
export type ApprovalTrendPoint = {
  month: string;
  averageHours: number | null;
  conflictRate: number | null;
};

// PRD v2.32: waktu sibuk. cells[hari 0 = Isnin .. 4 = Jumaat][jam dari CALENDAR_START_HOUR]
export type BusyHeatmap = {
  startHour: number;
  cells: number[][];
};

export type UsageReport = {
  totalBookings: number;
  conflictRate: number | null; // 0 hingga 1, null jika tiada percubaan
  conflictAttempts: number;
  averageApprovalHours: number | null;
  cancellationRate: number | null;
  topResources: { label: string; count: number }[];
  trend: TrendPoint[];
  approvalTrend: ApprovalTrendPoint[];
  heatmap: BusyHeatmap;
  rows: ReportRow[];
  resourceUsage: ResourceUsageRow[];
  loans: LoanRow[];
  maintenance: MaintenanceRow[];
};

const TOP_RESOURCES = 5;

export async function getUsageReport(
  filters: ReportFilters,
): Promise<UsageReport> {
  const [snapshot, schedules] = await Promise.all([loadSnapshot(), loadMaintenanceSchedules()]);
  const { reservations, items, sections, activityLogs } = snapshot;

  const matchesResource = (reservation: Reservation) =>
    !filters.resource ||
    items.some(
      (item) =>
        item.reservation_id === reservation.id &&
        (filters.resource?.type === "room"
          ? item.room_id
          : item.equipment_id) === filters.resource?.id,
    );
  const monthOf = (iso: string) => toLocalDate(new Date(iso)).slice(0, 7);
  const months = new Set(periodMonths(filters.period));
  const inPeriod = (iso: string) => months.has(monthOf(iso));

  const periodBookings = reservations.filter(
    (reservation) =>
      inPeriod(reservation.start_at) && matchesResource(reservation),
  );
  const periodIds = new Set(
    periodBookings.map((reservation) => reservation.id),
  );

  // Conflict Rate = disekat / (dicipta + disekat) dari activity_logs dalam tempoh, semua resource.
  const created = activityLogs.filter(
    (log) => log.action === "booking_created" && inPeriod(log.created_at),
  ).length;
  const conflicts = activityLogs.filter(
    (log) => log.action === "booking_conflict" && inPeriod(log.created_at),
  ).length;

  const decidedSections = (reservationIds: Set<string>) =>
    sections.filter(
      (section) =>
        reservationIds.has(section.reservation_id) && section.decided_at !== null && !section.auto_rejected,
    );
  // Purata (decided_at - created_at) bahagian yang diputuskan Admin, dalam jam.
  // Penolakan automatik (PRD v2.33) bukan keputusan Admin, jadi tidak dikira.
  const averageHours = (reservationIds: Set<string>) => {
    const decided = decidedSections(reservationIds);
    if (decided.length === 0) return null;
    const totalMs = decided.reduce(
      (sum, section) =>
        sum +
        // Data seed boleh ada decided_at sebelum created_at; tempoh negatif dikira 0
        Math.max(
          0,
          new Date(section.decided_at ?? 0).getTime() - new Date(section.created_at).getTime(),
        ),
      0,
    );
    return totalMs / decided.length / 3_600_000;
  };
  const averageApprovalHours = averageHours(periodIds);

  const usage = new Map<string, number>();
  items
    .filter((item) => {
      const reservation = periodBookings.find(
        (candidate) => candidate.id === item.reservation_id,
      );
      return (
        reservation &&
        reservation.status !== "cancelled" &&
        reservation.status !== "rejected"
      );
    })
    .forEach((item) => {
      const label = itemLabel(item, snapshot);
      usage.set(label, (usage.get(label) ?? 0) + 1);
    });

  const hoursBetween = (startIso: string, endIso: string) =>
    (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3_600_000;
  const activeBookings = new Map(
    periodBookings
      .filter((reservation) => reservation.status !== "cancelled" && reservation.status !== "rejected")
      .map((reservation) => [reservation.id, reservation]),
  );
  const matchesSchedule = (schedule: ScheduleRow) =>
    !filters.resource ||
    (filters.resource.type === "room" ? schedule.room_id : schedule.equipment_id) === filters.resource.id;
  const periodSchedules = schedules.filter(
    (schedule) => schedule.status !== "cancelled" && inPeriod(schedule.start_at) && matchesSchedule(schedule),
  );

  // Semua sumber disenaraikan (termasuk 0 tempahan) supaya sumber kurang digunakan kelihatan
  const resourceRows: { type: ResourceType; id: string; label: string; status: ResourceStatus }[] = [
    ...snapshot.rooms.map((room) => ({
      type: "room" as const,
      id: room.id,
      label: `${room.code} · ${room.name}`,
      status: room.status,
    })),
    ...snapshot.equipments.map((item) => ({
      type: "equipment" as const,
      id: item.id,
      label: item.name,
      status: item.status,
    })),
  ].filter((row) => !filters.resource || (filters.resource.type === row.type && filters.resource.id === row.id));
  const resourceUsage: ResourceUsageRow[] = resourceRows
    .map((row) => {
      const used = items.filter(
        (item) =>
          activeBookings.has(item.reservation_id) &&
          (row.type === "room" ? item.room_id : item.equipment_id) === row.id,
      );
      const maintenance = periodSchedules.filter(
        (schedule) => (row.type === "room" ? schedule.room_id : schedule.equipment_id) === row.id,
      );
      return {
        ...row,
        bookings: used.length,
        hours: used.reduce((sum, item) => {
          const reservation = activeBookings.get(item.reservation_id);
          return reservation ? sum + hoursBetween(reservation.start_at, reservation.end_at) : sum;
        }, 0),
        units: row.type === "equipment" ? used.reduce((sum, item) => sum + item.quantity, 0) : 0,
        maintenanceCount: maintenance.length,
        maintenanceHours: maintenance.reduce(
          (sum, schedule) => sum + hoursBetween(schedule.start_at, schedule.end_at),
          0,
        ),
      };
    })
    // Bilik dahulu, kemudian peralatan; dalam setiap jenis paling banyak digunakan dahulu
    .sort(
      (a, b) =>
        Number(a.type === "equipment") - Number(b.type === "equipment") ||
        b.bookings - a.bookings ||
        a.label.localeCompare(b.label),
    );

  // Pinjaman: peralatan dalam tempahan yang diluluskan / selesai (return_status bukan not_required)
  const nowIso = new Date().toISOString();
  const returnConfirmer = new Map<string, string>();
  activityLogs
    .filter((log) => log.action === "return_confirmed" && log.reservation_id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .forEach((log) => returnConfirmer.set(log.reservation_id ?? "", profileSummary(log.actor_id, snapshot).name));
  const loans: LoanRow[] = items
    .filter((item) => {
      if (item.resource_type !== "equipment" || item.return_status === "not_required") return false;
      if (filters.resource?.type === "equipment") return item.equipment_id === filters.resource.id;
      return periodIds.has(item.reservation_id);
    })
    .flatMap((item) => {
      const reservation = periodBookings.find((candidate) => candidate.id === item.reservation_id);
      if (!reservation || (reservation.status !== "approved" && reservation.status !== "completed")) return [];
      const borrower = profileSummary(reservation.requester_id, snapshot);
      const returnedAt = item.return_status === "returned" ? item.returned_at : null;
      const state: LoanState = returnedAt
        ? returnedAt > reservation.end_at
          ? "returned_late"
          : "returned"
        : reservation.end_at < nowIso
          ? "overdue"
          : "outstanding";
      return [
        {
          reference: reservation.reference_number,
          borrower: borrower.name,
          department: borrower.department ?? "",
          phone: borrower.phone ?? "",
          equipment: itemLabel(item, snapshot),
          quantity: item.quantity,
          startAt: reservation.start_at,
          dueAt: reservation.end_at,
          returnedAt,
          state,
          confirmedBy: returnedAt ? (returnConfirmer.get(reservation.id) ?? "") : "",
        },
      ];
    })
    .sort((a, b) => b.startAt.localeCompare(a.startAt) || a.equipment.localeCompare(b.equipment));

  const maintenance: MaintenanceRow[] = periodSchedules
    .map((schedule) => ({
      label:
        schedule.resource_type === "room"
          ? itemLabel({ resource_type: "room", room_id: schedule.room_id, equipment_id: null }, snapshot)
          : itemLabel({ resource_type: "equipment", room_id: null, equipment_id: schedule.equipment_id }, snapshot),
      type: schedule.resource_type,
      startAt: schedule.start_at,
      endAt: schedule.end_at,
      reason: schedule.reason,
      status: schedule.status,
      cancelledBookings: schedule.cancelled_bookings,
      createdBy: profileSummary(schedule.created_by, snapshot).name,
    }))
    .sort((a, b) => b.startAt.localeCompare(a.startAt));

  return {
    totalBookings: periodBookings.length, // tempahan yang bermula dalam tempoh dipilih
    conflictRate:
      created + conflicts === 0 ? null : conflicts / (created + conflicts),
    conflictAttempts: conflicts,
    averageApprovalHours,
    cancellationRate:
      periodBookings.length === 0
        ? null
        : periodBookings.filter(
            (reservation) => reservation.status === "cancelled",
          ).length / periodBookings.length,
    topResources: [...usage.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, TOP_RESOURCES),
    trend: trendMonths(filters.period).map((month) => {
      const monthBookings = reservations.filter(
        (reservation) =>
          monthOf(reservation.start_at) === month && matchesResource(reservation),
      );
      const byStatus = Object.fromEntries(
        BOOKING_STATUSES.map((status) => [
          status,
          monthBookings.filter((reservation) => reservation.status === status).length,
        ]),
      ) as Record<BookingStatus, number>;
      return { month, count: monthBookings.length, byStatus };
    }),
    approvalTrend: trendMonths(filters.period).map((month) => {
      const monthIds = new Set(
        reservations
          .filter(
            (reservation) =>
              monthOf(reservation.start_at) === month && matchesResource(reservation),
          )
          .map((reservation) => reservation.id),
      );
      const monthCreated = activityLogs.filter(
        (log) => log.action === "booking_created" && monthOf(log.created_at) === month,
      ).length;
      const monthConflicts = activityLogs.filter(
        (log) => log.action === "booking_conflict" && monthOf(log.created_at) === month,
      ).length;
      return {
        month,
        averageHours: averageHours(monthIds),
        conflictRate:
          monthCreated + monthConflicts === 0
            ? null
            : monthConflicts / (monthCreated + monthConflicts),
      };
    }),
    heatmap: busyHeatmap([...activeBookings.values()]),
    rows: periodBookings
      .sort((a, b) => a.start_at.localeCompare(b.start_at))
      .map((reservation) => {
        const requester = profileSummary(reservation.requester_id, snapshot);
        return {
          reference: reservation.reference_number,
          title: reservation.title,
          requester: requester.name,
          department: requester.department ?? "",
          startAt: reservation.start_at,
          endAt: reservation.end_at,
          status: reservation.status,
          resources: items
            .filter((item) => item.reservation_id === reservation.id)
            .map((item) =>
              item.resource_type === "equipment"
                ? `${itemLabel(item, snapshot)} x${item.quantity}`
                : itemLabel(item, snapshot),
            )
            .join("; "),
          createdAt: reservation.created_at,
        };
      }),
    resourceUsage,
    loans,
    maintenance,
  };
}

// Bilangan tempahan aktif yang meliputi setiap slot sejam (Isnin hingga Jumaat, waktu kalendar FR6.1)
function busyHeatmap(bookings: Reservation[]): BusyHeatmap {
  const hours = CALENDAR_END_HOUR - CALENDAR_START_HOUR;
  const cells = Array.from({ length: 5 }, () => Array<number>(hours).fill(0));
  for (const booking of bookings) {
    const start = new Date(booking.start_at);
    // getUTCDay pada tarikh tempatan: 0 Ahad .. 6 Sabtu
    const weekday = new Date(`${toLocalDate(start)}T00:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const startMinutes = toLocalMinutes(start);
    const endMinutes =
      startMinutes + (new Date(booking.end_at).getTime() - start.getTime()) / 60_000;
    for (let hour = 0; hour < hours; hour += 1) {
      const slotStart = (CALENDAR_START_HOUR + hour) * 60;
      if (startMinutes < slotStart + 60 && endMinutes > slotStart) {
        cells[weekday - 1][hour] += 1;
      }
    }
  }
  return { startHour: CALENDAR_START_HOUR, cells };
}

// FR8.6: jadual penyelenggaraan. RLS: Admin sahaja boleh baca (maintenance_schedules_select_admin).
const instant = z.string().transform((value) => new Date(value).toISOString());
const scheduleSchema = z.object({
  resource_type: z.enum(["room", "equipment"]),
  room_id: z.string().nullable(),
  equipment_id: z.string().nullable(),
  start_at: instant,
  end_at: instant,
  reason: z.string(),
  status: z.enum(MAINTENANCE_STATUSES),
  cancelled_bookings: z.number(),
  created_by: z.string(),
});
type ScheduleRow = z.infer<typeof scheduleSchema>;

async function loadMaintenanceSchedules(): Promise<ScheduleRow[]> {
  const supabase = await createClient();
  // Berperingkat 1,000 (had PostgREST), ikut id menaik
  const { data, error } = await fetchAllRows((afterId, limit) => {
    const query = supabase
      .from("maintenance_schedules")
      .select(["id", ...Object.keys(scheduleSchema.shape)].join(", "))
      .order("id")
      .limit(limit);
    return afterId ? query.gt("id", afterId) : query;
  });
  if (error) throw new Error(`Failed to load maintenance schedules: ${error.code}`);
  return z.array(scheduleSchema).parse(data);
}
