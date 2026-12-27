"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { getUsageReport } from "@/lib/data/reports";
import {
  periodSlug,
  REPORT_EXPORT_KINDS,
  type ReportExportKind,
  reportPeriodSchema,
} from "@/lib/report-period";
import { getCurrentUser } from "@/lib/session";
import { isAdminRole } from "@/lib/constants";

const exportInputSchema = z.object({
  kind: z.enum(REPORT_EXPORT_KINDS).default("bookings"),
  period: reportPeriodSchema,
  resource: z
    .object({ type: z.enum(["room", "equipment"]), id: z.uuid() })
    .nullable(),
});

const FILE_PREFIX: Record<ReportExportKind, string> = {
  bookings: "laporan-tempahan",
  usage: "laporan-penggunaan-sumber",
  loans: "laporan-pinjaman-pemulangan",
  maintenance: "laporan-penyelenggaraan",
};

// FR10.3 / FR10.4: Admin sahaja, disemak di server. PDF melalui dialog cetak (FR10.5).
export async function exportReportCSV(
  input: unknown,
): Promise<ActionResult<{ filename: string; content: string }>> {
  const user = await getCurrentUser();
  if (!user || !isAdminRole(user.role))
    return { ok: false, errorKey: "errors.noAccess" };

  const parsed = exportInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };

  const t = await getTranslations();
  const report = await getUsageReport(parsed.data);
  const hours = (value: number) => value.toFixed(1);
  const tables: Record<ReportExportKind, () => string[][]> = {
    bookings: () => [
      [
        t("reports.colReference"),
        t("reports.colTitle"),
        t("reports.colRequester"),
        t("reports.colDepartment"),
        t("reports.colResource"),
        t("reports.colStart"),
        t("reports.colEnd"),
        t("reports.colStatus"),
        t("reports.colCreatedAt"),
      ],
      ...report.rows.map((row) => [
        row.reference,
        row.title,
        row.requester,
        row.department,
        row.resources,
        toMytText(row.startAt),
        toMytText(row.endAt),
        t(`status.${row.status}`),
        toMytText(row.createdAt),
      ]),
    ],
    usage: () => [
      [
        t("reports.colResource"),
        t("reports.colType"),
        t("reports.colResourceStatus"),
        t("reports.colBookings"),
        t("reports.colHours"),
        t("reports.colUnits"),
        t("reports.colMaintenanceCount"),
        t("reports.colMaintenanceHours"),
      ],
      ...report.resourceUsage.map((row) => [
        row.label,
        t(`reports.resourceTypes.${row.type}`),
        t(`resourceStatus.${row.status}`),
        String(row.bookings),
        hours(row.hours),
        row.type === "equipment" ? String(row.units) : "",
        String(row.maintenanceCount),
        hours(row.maintenanceHours),
      ]),
    ],
    loans: () => [
      [
        t("reports.colReference"),
        t("reports.colBorrower"),
        t("reports.colDepartment"),
        t("reports.colPhone"),
        t("reports.colEquipment"),
        t("reports.colQuantity"),
        t("reports.colBorrowed"),
        t("reports.colDue"),
        t("reports.colReturned"),
        t("reports.colReturnStatus"),
        t("reports.colConfirmedBy"),
      ],
      ...report.loans.map((loan) => [
        loan.reference,
        loan.borrower,
        loan.department,
        loan.phone,
        loan.equipment,
        String(loan.quantity),
        toMytText(loan.startAt),
        toMytText(loan.dueAt),
        loan.returnedAt ? toMytText(loan.returnedAt) : "",
        t(`reports.loanStates.${loan.state}`),
        loan.confirmedBy,
      ]),
    ],
    maintenance: () => [
      [
        t("reports.colResource"),
        t("reports.colType"),
        t("reports.colStart"),
        t("reports.colEnd"),
        t("reports.colReason"),
        t("reports.colStatus"),
        t("reports.colCancelledBookings"),
        t("reports.colCreatedBy"),
      ],
      ...report.maintenance.map((row) => [
        row.label,
        t(`reports.resourceTypes.${row.type}`),
        toMytText(row.startAt),
        toMytText(row.endAt),
        row.reason,
        t(`maintenance.statuses.${row.status}`),
        String(row.cancelledBookings),
        row.createdBy,
      ]),
    ],
  };

  // BOM supaya Excel baca UTF-8 dengan betul
  const content =
    "\uFEFF" +
    tables[parsed.data.kind]()
      .map((cells) => cells.map(csvCell).join(","))
      .join("\r\n");
  return {
    ok: true,
    data: {
      filename: `${FILE_PREFIX[parsed.data.kind]}-${periodSlug(parsed.data.period)}.csv`,
      content,
    },
  };
}

function csvCell(value: string): string {
  // Elak formula injection dalam Excel
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

// Masa MYT (UTC+8) dalam format YYYY-MM-DD HH:mm
function toMytText(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 3_600_000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}
