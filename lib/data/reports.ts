import "server-only";

import type { BookingStatus } from "@/lib/constants";
import { toLocalDate } from "@/lib/datetime";
import {
  periodMonths,
  type ReportPeriod,
  trendMonths,
} from "@/lib/report-period";
import type { Reservation, ResourceRef } from "@/lib/types";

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

export type UsageReport = {
  totalBookings: number;
  conflictRate: number | null; // 0 hingga 1, null jika tiada percubaan
  conflictAttempts: number;
  averageApprovalHours: number | null;
  cancellationRate: number | null;
  topResources: { label: string; count: number }[];
  trend: { month: string; count: number }[];
  rows: ReportRow[];
};

const TOP_RESOURCES = 5;

export async function getUsageReport(
  filters: ReportFilters,
): Promise<UsageReport> {
  const snapshot = await loadSnapshot();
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

  const decided = sections.filter(
    (section) =>
      periodIds.has(section.reservation_id) && section.decided_at !== null,
  );
  // Purata (decided_at - created_at) bahagian yang sudah diputuskan
  const averageApprovalHours =
    decided.length === 0
      ? null
      : decided.reduce(
          (sum, section) =>
            sum +
            (new Date(section.decided_at ?? 0).getTime() -
              new Date(section.created_at).getTime()),
          0,
        ) /
        decided.length /
        3_600_000;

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
    trend: trendMonths(filters.period).map((month) => ({
      month,
      count: reservations.filter(
        (reservation) =>
          monthOf(reservation.start_at) === month &&
          matchesResource(reservation),
      ).length,
    })),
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
  };
}
