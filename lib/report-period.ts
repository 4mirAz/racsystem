import { z } from "zod";

// FR10.1 (PRD v2.9): laporan ikut satu bulan, 6 bulan atau satu tahun.
// anchor: YYYY-MM untuk month dan 6m (bulan terakhir tempoh), YYYY untuk year.
export const REPORT_RANGES = ["month", "6m", "year"] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];
export type ReportPeriod = { range: ReportRange; anchor: string };

export const SIX_MONTHS = 6;
const MONTHS_IN_YEAR = 12;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_PATTERN = /^\d{4}$/;

export const reportPeriodSchema = z.union([
  z.object({
    range: z.enum(["month", "6m"]),
    anchor: z.string().regex(MONTH_PATTERN),
  }),
  z.object({
    range: z.literal("year"),
    anchor: z.string().regex(YEAR_PATTERN),
  }),
]);

export function isReportRange(value: string | undefined): value is ReportRange {
  return REPORT_RANGES.some((range) => range === value);
}

// Bulan YYYY-MM berakhir dengan bulan diberi, paling lama dahulu
export function previousMonths(month: string, count: number): string[] {
  const [year, monthNumber] = month.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      Date.UTC(year, monthNumber - 1 - (count - 1 - index), 1),
    );
    return date.toISOString().slice(0, 7);
  });
}

// Semua bulan dalam tempoh, paling lama dahulu
export function periodMonths(period: ReportPeriod): string[] {
  if (period.range === "month") return [period.anchor];
  if (period.range === "6m") return previousMonths(period.anchor, SIX_MONTHS);
  return previousMonths(`${period.anchor}-12`, MONTHS_IN_YEAR);
}

// Carta trend: bulan tunggal tunjuk 6 bulan hingga bulan itu sebagai konteks
export function trendMonths(period: ReportPeriod): string[] {
  return period.range === "month"
    ? previousMonths(period.anchor, SIX_MONTHS)
    : periodMonths(period);
}

// Nama fail CSV: 2026-12, 2026-07_2026-12, 2026
export function periodSlug(period: ReportPeriod): string {
  const months = periodMonths(period);
  if (period.range === "year") return period.anchor;
  return months.length === 1
    ? months[0]
    : `${months[0]}_${months[months.length - 1]}`;
}

// PRD v2.27 (PQ25): satu CSV bagi setiap jenis laporan, boleh dibuka dalam Excel
export const REPORT_EXPORT_KINDS = ["bookings", "usage", "loans", "maintenance"] as const;
export type ReportExportKind = (typeof REPORT_EXPORT_KINDS)[number];
