"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { getUsageReport } from "@/lib/data/reports";
import { periodSlug, reportPeriodSchema } from "@/lib/report-period";
import { getCurrentUser } from "@/lib/session";
import { isAdminRole } from "@/lib/constants";

const exportInputSchema = z.object({
  period: reportPeriodSchema,
  resource: z
    .object({ type: z.enum(["room", "equipment"]), id: z.uuid() })
    .nullable(),
});

// FR10.3 / FR10.4: CSV sahaja (tiada PDF). Admin sahaja, disemak di server.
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
  const header = [
    t("reports.colReference"),
    t("reports.colTitle"),
    t("reports.colRequester"),
    t("reports.colDepartment"),
    t("reports.colResource"),
    t("reports.colStart"),
    t("reports.colEnd"),
    t("reports.colStatus"),
    t("reports.colCreatedAt"),
  ];
  const lines = report.rows.map((row) =>
    [
      row.reference,
      row.title,
      row.requester,
      row.department,
      row.resources,
      toMytText(row.startAt),
      toMytText(row.endAt),
      t(`status.${row.status}`),
      toMytText(row.createdAt),
    ].map(csvCell),
  );

  // BOM supaya Excel baca UTF-8 dengan betul
  const content =
    "\uFEFF" +
    [header.map(csvCell), ...lines]
      .map((cells) => cells.join(","))
      .join("\r\n");
  return {
    ok: true,
    data: {
      filename: `laporan-tempahan-${periodSlug(parsed.data.period)}.csv`,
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
