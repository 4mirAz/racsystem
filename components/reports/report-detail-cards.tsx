import { getFormatter, getTranslations } from "next-intl/server";

import { ExportCsvButton } from "@/components/reports/export-csv-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LOAN_STATES, type LoanState, type UsageReport } from "@/lib/data/reports";
import type { ReportPeriod } from "@/lib/report-period";
import type { ResourceRef } from "@/lib/types";

const LOAN_ROWS_SHOWN = 10; // senarai penuh melalui CSV

// Token status sedia ada (DESIGN_SYSTEM Section 6); label teks sentiasa dipapar, bukan warna sahaja
const LOAN_TONE: Record<LoanState, string> = {
  outstanding: "border-status-pending/40 bg-status-pending/15 text-foreground",
  overdue: "border-status-rejected/40 bg-status-rejected/15 text-status-rejected",
  returned: "border-status-approved/40 bg-status-approved/15 text-status-approved",
  returned_late: "border-warning/40 bg-warning/15 text-foreground",
};

type ReportDetailCardsProps = {
  report: UsageReport;
  period: ReportPeriod;
  resource: ResourceRef | null;
  periodLabel: string;
};

// PRD v2.27 (PQ10, PQ25): penggunaan setiap sumber, rekod pinjaman dan pemulangan, kekerapan penyelenggaraan.
// Setiap kad ada CSV sendiri (boleh dibuka dalam Excel). Semua ikut tapisan tempoh dan sumber.
export async function ReportDetailCards({ report, period, resource, periodLabel }: ReportDetailCardsProps) {
  const t = await getTranslations();
  const format = await getFormatter();
  const hours = (value: number) =>
    t("reports.hours", { value: format.number(value, { maximumFractionDigits: 1 }) });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });

  const unusedCount = report.resourceUsage.filter((row) => row.bookings === 0).length;
  const loanCounts = LOAN_STATES.map((state) => ({
    state,
    count: report.loans.filter((loan) => loan.state === state).length,
  }));
  const loansShown = report.loans.slice(0, LOAN_ROWS_SHOWN);

  // Kumpul jadual penyelenggaraan ikut sumber, paling kerap dahulu
  const maintenanceByResource = [
    ...report.maintenance
      .reduce((groups, row) => {
        const group = groups.get(row.label) ?? {
          label: row.label,
          type: row.type,
          count: 0,
          hours: 0,
          cancelled: 0,
          latestReason: row.reason, // senarai sudah tersusun terbaru dahulu
        };
        group.count += 1;
        group.hours += (new Date(row.endAt).getTime() - new Date(row.startAt).getTime()) / 3_600_000;
        group.cancelled += row.cancelledBookings;
        groups.set(row.label, group);
        return groups;
      }, new Map<string, { label: string; type: "room" | "equipment"; count: number; hours: number; cancelled: number; latestReason: string }>())
      .values(),
  ].sort((a, b) => b.count - a.count || b.hours - a.hours || a.label.localeCompare(b.label));

  const csv = (kind: "usage" | "loans" | "maintenance") => (
    <CardAction>
      <ExportCsvButton period={period} resource={resource} kind={kind} size="sm" />
    </CardAction>
  );

  return (
    <>
      <Card data-reveal>
        <CardHeader>
          <CardTitle>{t("reports.usageTitle")}</CardTitle>
          <CardDescription>
            {report.resourceUsage.length === 0
              ? periodLabel
              : t("reports.usageHelp", { period: periodLabel, unused: unusedCount })}
          </CardDescription>
          {csv("usage")}
        </CardHeader>
        <CardContent>
          {report.resourceUsage.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("reports.noData")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.colResource")}</TableHead>
                  <TableHead>{t("reports.colType")}</TableHead>
                  <TableHead className="text-right">{t("reports.colBookings")}</TableHead>
                  <TableHead className="text-right">{t("reports.colHours")}</TableHead>
                  <TableHead className="text-right">{t("reports.colUnits")}</TableHead>
                  <TableHead className="text-right">{t("reports.colMaintenanceCount")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.resourceUsage.map((row) => (
                  <TableRow key={`${row.type}-${row.id}`}>
                    <TableCell className="font-medium">
                      <span className="flex flex-wrap items-center gap-2">
                        {row.label}
                        {row.bookings === 0 && (
                          <Badge variant="outline" className="font-normal text-muted-foreground">
                            {t("reports.unused")}
                          </Badge>
                        )}
                        {row.status !== "active" && (
                          <Badge variant="outline" className="font-normal text-muted-foreground">
                            {t(`resourceStatus.${row.status}`)}
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {t(`reports.resourceTypes.${row.type}`)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{format.number(row.bookings)}</TableCell>
                    <TableCell className="text-right tabular-nums">{hours(row.hours)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.type === "equipment" ? format.number(row.units) : "–"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{format.number(row.maintenanceCount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card data-reveal>
        <CardHeader>
          <CardTitle>{t("reports.loansTitle")}</CardTitle>
          <CardDescription>
            {report.loans.length === 0
              ? periodLabel
              : t("reports.loansHelp", { shown: loansShown.length, total: report.loans.length })}
          </CardDescription>
          {csv("loans")}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {report.loans.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("reports.noLoans")}</p>
          ) : (
            <>
              <ul className="flex flex-wrap gap-2" aria-label={t("reports.loanSummary")}>
                {loanCounts.map(({ state, count }) => (
                  <li key={state}>
                    <Badge variant="outline" className={LOAN_TONE[state]}>
                      {t(`reports.loanStates.${state}`)}
                      <span className="tabular-nums">{format.number(count)}</span>
                    </Badge>
                  </li>
                ))}
              </ul>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("reports.colReference")}</TableHead>
                    <TableHead>{t("reports.colBorrower")}</TableHead>
                    <TableHead>{t("reports.colEquipment")}</TableHead>
                    <TableHead>{t("reports.colBorrowed")}</TableHead>
                    <TableHead>{t("reports.colDue")}</TableHead>
                    <TableHead>{t("reports.colReturned")}</TableHead>
                    <TableHead>{t("reports.colReturnStatus")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loansShown.map((loan) => (
                    <TableRow key={`${loan.reference}-${loan.equipment}`}>
                      <TableCell className="font-mono text-[13px] font-semibold">{loan.reference}</TableCell>
                      <TableCell>
                        {loan.borrower}
                        {loan.phone && (
                          <span className="block text-xs text-muted-foreground tabular-nums">{loan.phone}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {loan.equipment} <span className="text-muted-foreground">x{loan.quantity}</span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{dateTime(loan.startAt)}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">{dateTime(loan.dueAt)}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {loan.returnedAt ? dateTime(loan.returnedAt) : "–"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={LOAN_TONE[loan.state]}>
                          {t(`reports.loanStates.${loan.state}`)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>

      <Card data-reveal>
        <CardHeader>
          <CardTitle>{t("reports.maintenanceTitle")}</CardTitle>
          <CardDescription>
            {maintenanceByResource.length === 0
              ? periodLabel
              : t("reports.maintenanceHelp", { count: report.maintenance.length })}
          </CardDescription>
          {csv("maintenance")}
        </CardHeader>
        <CardContent>
          {maintenanceByResource.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("reports.noMaintenance")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.colResource")}</TableHead>
                  <TableHead>{t("reports.colType")}</TableHead>
                  <TableHead className="text-right">{t("reports.colMaintenanceCount")}</TableHead>
                  <TableHead className="text-right">{t("reports.colMaintenanceHours")}</TableHead>
                  <TableHead className="text-right">{t("reports.colCancelledBookings")}</TableHead>
                  <TableHead>{t("reports.colLatestReason")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {maintenanceByResource.map((group) => (
                  <TableRow key={group.label}>
                    <TableCell className="font-medium">{group.label}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {t(`reports.resourceTypes.${group.type}`)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{format.number(group.count)}</TableCell>
                    <TableCell className="text-right tabular-nums">{hours(group.hours)}</TableCell>
                    <TableCell className="text-right tabular-nums">{format.number(group.cancelled)}</TableCell>
                    <TableCell className="max-w-64 truncate" title={group.latestReason}>
                      {group.latestReason}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
