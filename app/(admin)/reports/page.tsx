import {
  CalendarClock,
  ClipboardCheck,
  Hourglass,
  type LucideIcon,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { StatusBadge } from "@/components/bookings/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { ExportCsvButton } from "@/components/reports/export-csv-button";
import { ExportPdfButton } from "@/components/reports/export-pdf-button";
import { ReportDetailCards } from "@/components/reports/report-detail-cards";
import { ReportDocument } from "@/components/reports/report-document";
import { ReportFilters } from "@/components/reports/report-filters";
import { TrendChart } from "@/components/reports/trend-chart";
import {
  Card,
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
import { formatResourceParam, parseResourceParam } from "@/lib/calendar-view";
import { getAdminDashboard } from "@/lib/data/dashboard";
import { getUsageReport } from "@/lib/data/reports";
import { listAllResources } from "@/lib/data/resources";
import { toLocalDate } from "@/lib/datetime";
import {
  isReportRange,
  periodMonths,
  previousMonths,
  type ReportPeriod,
  type ReportRange,
} from "@/lib/report-period";
import { cn } from "@/lib/utils";
import { requireUser } from "@/lib/session";
import { NoAccess } from "@/components/layout/no-access";
import { isAdminRole, managedResourceType } from "@/lib/constants";

const MONTH_OPTIONS = 12;
const YEAR_OPTIONS = 3; // tahun semasa dan 2 tahun sebelumnya
const RECENT_ROWS = 5; // senarai penuh melalui Export CSV (FR10.3)
const MAINTENANCE_NAMES_SHOWN = 2;

// UC10 + FR11.2 (PRD v2.6): halaman utama Admin (menu "Dashboard", PRD v2.21). Ringkasan hari ini di atas,
// laporan ikut tempoh di bawah. FR10.5: cetakan / PDF guna ReportDocument (dokumen rasmi), bukan paparan skrin.
// Admin sahaja (app/(admin)/layout.tsx + semakan semula dalam actions/reports.ts).
export default async function ReportsPage({
  searchParams,
}: PageProps<"/reports">) {
  // Semakan Admin di halaman juga: layout dan page dirender berasingan, jadi data
  // halaman tidak boleh dimuat untuk Staff walaupun layout papar Tiada akses (FR1.6, FR10.4).
  const user = await requireUser();
  if (!isAdminRole(user.role)) return <NoAccess />;
  const t = await getTranslations();
  const format = await getFormatter();
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] : value;

  const now = new Date();
  const currentMonth = toLocalDate(now).slice(0, 7);
  const currentYear = Number(currentMonth.slice(0, 4));
  const months = previousMonths(currentMonth, MONTH_OPTIONS).reverse();
  const years = Array.from({ length: YEAR_OPTIONS }, (_, index) =>
    String(currentYear - index),
  );
  const anchorValues: Record<ReportRange, string[]> = {
    month: months,
    "6m": months,
    year: years,
  };

  // ?range=month|6m|year&at=YYYY-MM|YYYY. Nilai luar senarai jatuh ke bulan semasa.
  const rangeParam = first(params.range);
  const range: ReportRange = isReportRange(rangeParam) ? rangeParam : "month";
  const atParam = first(params.at);
  const period: ReportPeriod =
    atParam && anchorValues[range].includes(atParam)
      ? { range, anchor: atParam }
      : {
          range,
          anchor: range === "year" ? String(currentYear) : currentMonth,
        };

  const { rooms, equipments } = await listAllResources();
  const requested = parseResourceParam(first(params.resource));
  const resource =
    requested &&
    (requested.type === "room" ? rooms : equipments).some(
      (candidate) => candidate.id === requested.id,
    )
      ? requested
      : null;

  const [report, today] = await Promise.all([
    getUsageReport({ period, resource }),
    getAdminDashboard(now, managedResourceType(user.role)),
  ]);

  const monthLabel = (value: string) => {
    const [year, monthNumber] = value.split("-").map(Number);
    return format.dateTime(new Date(Date.UTC(year, monthNumber - 1, 15)), {
      month: "long",
      year: "numeric",
    });
  };
  // "Disember 2026", "Jul – Dis 2026" atau "2026"
  const periodLabel = (value: ReportPeriod) => {
    if (value.range === "year") return value.anchor;
    if (value.range === "month") return monthLabel(value.anchor);
    const monthsInPeriod = periodMonths(value);
    const toDate = (month: string) => {
      const [year, monthNumber] = month.split("-").map(Number);
      return new Date(Date.UTC(year, monthNumber - 1, 15));
    };
    return format
      .dateTimeRange(
        toDate(monthsInPeriod[0]),
        toDate(monthsInPeriod[monthsInPeriod.length - 1]),
        {
          month: "short",
          year: "numeric",
        },
      )
      .replace(/[\u2009\u202F\u00A0]/g, " "); // ICU Node dan pelayar beza ruang, elak hydration mismatch
  };
  const percent = (value: number | null) =>
    value === null
      ? t("reports.noData")
      : format.number(value, { style: "percent", maximumFractionDigits: 1 });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  const maxUse = Math.max(
    1,
    ...report.topResources.map((entry) => entry.count),
  );
  const recentRows = [...report.rows]
    .sort((a, b) => b.startAt.localeCompare(a.startAt))
    .slice(0, RECENT_ROWS);

  const resourceLabel = resource
    ? resource.type === "room"
      ? rooms
          .filter((room) => room.id === resource.id)
          .map((room) => `${room.code} · ${room.name}`)[0]
      : equipments.find((item) => item.id === resource.id)?.name
    : null;
  const periodCode =
    period.range === "6m" ? `${period.anchor}-6M` : period.anchor;

  const maintenanceNames = today.maintenanceResources
    .slice(0, MAINTENANCE_NAMES_SHOWN)
    .map((item) => item.label);
  const maintenanceMore =
    today.maintenanceResources.length - maintenanceNames.length;

  return (
    <div>
      <div className="hidden print:block">
        <ReportDocument
          report={report}
          reportNumber={`RPT-${periodCode}`}
          periodLabel={periodLabel(period)}
          resourceLabel={resourceLabel ?? t("reports.allResources")}
          trend={report.trend.map((point) => ({
            label: monthLabel(point.month),
            count: point.count,
          }))}
          generatedAt={now}
          generatedBy={user.full_name}
        />
      </div>
      <div className="print:hidden">
        <PageHeader
          title={t("nav.dashboard")}
          description={t("reports.description")}
        />
        <div className="flex flex-col gap-8">
          <section
            aria-labelledby="today-heading"
            className="flex flex-col gap-3"
          >
            <SectionHeading
              id="today-heading"
              title={t("reports.todaySection")}
              meta={format.dateTime(now, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            />
            <StatStrip>
              <Stat
                icon={ClipboardCheck}
                label={t("dashboard.approvalQueue")}
                value={format.number(today.pendingApprovals)}
                count={today.pendingApprovals}
                href="/admin/approvals"
                isAlert={today.pendingApprovals > 0}
              />
              <Stat
                icon={CalendarClock}
                label={t("dashboard.todayBookings")}
                value={format.number(today.todayBookings)}
                count={today.todayBookings}
                href="/calendar?view=day"
              />
              <Stat
                icon={Wrench}
                label={t("dashboard.maintenance")}
                value={format.number(today.maintenanceResources.length)}
                count={today.maintenanceResources.length}
                help={
                  maintenanceNames.length === 0
                    ? t("dashboard.noMaintenance")
                    : [
                        maintenanceNames.join(", "),
                        maintenanceMore > 0
                          ? t("dashboard.moreResources", {
                              count: maintenanceMore,
                            })
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" ")
                }
                href="/admin/resources"
              />
              <Stat
                icon={Hourglass}
                label={t("dashboard.activeWaiting")}
                value={format.number(today.activeWaitingList)}
                count={today.activeWaitingList}
              />
            </StatStrip>
          </section>

          <section
            aria-labelledby="monthly-heading"
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <SectionHeading
                id="monthly-heading"
                title={t("reports.monthlySection")}
                meta={periodLabel(period)}
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <ReportFilters
                  period={period}
                  currentMonth={currentMonth}
                  anchorOptions={{
                    month: months.map((value) => ({
                      value,
                      label: monthLabel(value),
                    })),
                    "6m": months.map((value) => ({
                      value,
                      label: periodLabel({ range: "6m", anchor: value }),
                    })),
                    year: years.map((value) => ({ value, label: value })),
                  }}
                  resource={resource ? formatResourceParam(resource) : null}
                  rooms={rooms.map((room) => ({
                    value: formatResourceParam({ type: "room", id: room.id }),
                    label: `${room.code} · ${room.name}`,
                  }))}
                  equipments={equipments.map((item) => ({
                    value: formatResourceParam({
                      type: "equipment",
                      id: item.id,
                    }),
                    label: item.name,
                  }))}
                />
                <ExportCsvButton period={period} resource={resource} />
                <ExportPdfButton
                  fileName={t("reports.pdfFileName", { period: periodCode })}
                />
              </div>
            </div>

            <StatStrip>
              <Stat
                label={t("reports.totalBookings")}
                value={format.number(report.totalBookings)}
                count={report.totalBookings}
              />
              <Stat
                label={t("reports.conflictRate")}
                value={percent(report.conflictRate)}
                help={t("reports.conflictHelp", {
                  count: report.conflictAttempts,
                })}
              />
              <Stat
                label={t("reports.avgApproval")}
                value={
                  report.averageApprovalHours === null
                    ? t("reports.noData")
                    : t("reports.hours", {
                        value: format.number(report.averageApprovalHours, {
                          maximumFractionDigits: 1,
                        }),
                      })
                }
              />
              <Stat
                label={t("reports.cancellationRate")}
                value={percent(report.cancellationRate)}
              />
            </StatStrip>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2" data-reveal>
                <CardHeader>
                  <CardTitle>{t("reports.trend")}</CardTitle>
                  <CardDescription>
                    {period.range === "month"
                      ? t("reports.trendHelpMonth")
                      : t("reports.trendHelpPeriod")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <TrendChart data={report.trend} />
                </CardContent>
              </Card>
              <Card data-reveal>
                <CardHeader>
                  <CardTitle>{t("reports.topResources")}</CardTitle>
                  <CardDescription>{periodLabel(period)}</CardDescription>
                </CardHeader>
                <CardContent>
                  {report.topResources.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t("reports.noData")}
                    </p>
                  ) : (
                    <ol className="flex flex-col gap-3">
                      {report.topResources.map((entry) => (
                        <li key={entry.label} className="flex flex-col gap-1">
                          <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="truncate font-medium">
                              {entry.label}
                            </span>
                            <span className="shrink-0 text-muted-foreground tabular-nums">
                              {t("reports.uses", { count: entry.count })}
                            </span>
                          </div>
                          <div
                            className="h-2 rounded-full bg-muted"
                            aria-hidden
                          >
                            <div
                              className="h-2 rounded-full bg-primary"
                              style={{
                                width: `${(entry.count / maxUse) * 100}%`,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card data-reveal>
              <CardHeader>
                <CardTitle>{t("reports.recentBookings")}</CardTitle>
                <CardDescription>
                  {report.rows.length === 0
                    ? periodLabel(period)
                    : t("reports.recentHelp", {
                        shown: recentRows.length,
                        total: report.rows.length,
                      })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {recentRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("reports.noData")}
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("reports.colReference")}</TableHead>
                        <TableHead>{t("reports.colTitle")}</TableHead>
                        <TableHead>{t("reports.colRequester")}</TableHead>
                        <TableHead>{t("reports.colResource")}</TableHead>
                        <TableHead>{t("reports.colStart")}</TableHead>
                        <TableHead>{t("reports.colStatus")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recentRows.map((row) => (
                        <TableRow key={row.reference}>
                          <TableCell className="font-mono text-[13px] font-semibold">
                            {row.reference}
                          </TableCell>
                          <TableCell className="max-w-56 truncate">
                            {row.title}
                          </TableCell>
                          <TableCell>
                            {row.requester}
                            {row.department && (
                              <span className="block text-xs text-muted-foreground">
                                {row.department}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="max-w-56 truncate">
                            {row.resources}
                          </TableCell>
                          <TableCell className="whitespace-nowrap tabular-nums">
                            {dateTime(row.startAt)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={row.status} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <ReportDetailCards
              report={report}
              period={period}
              resource={resource}
              periodLabel={periodLabel(period)}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  meta,
}: {
  id: string;
  title: string;
  meta: string;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      <span className="text-sm text-muted-foreground">{meta}</span>
    </div>
  );
}

// Satu jalur angka dengan garis pemisah 1px (bukan 4 kotak berasingan)
function StatStrip({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
      {children}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  help,
  href,
  count,
  isAlert = false,
}: {
  icon?: LucideIcon;
  label: string;
  value: string;
  help?: string;
  href?: string;
  // Nilai mentah untuk animasi kira naik (data-count). Kosong untuk peratus.
  count?: number;
  isAlert?: boolean;
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        {Icon && (
          <Icon
            className={cn("size-4 shrink-0", isAlert && "text-warning")}
            aria-hidden
          />
        )}
        {label}
      </span>
      <span className="text-2xl font-semibold tabular-nums" data-count={count}>
        {value}
      </span>
      {help && (
        <span className="truncate text-xs text-muted-foreground">{help}</span>
      )}
    </>
  );
  const className = "flex min-w-0 flex-col gap-1 bg-surface p-4";
  return href ? (
    <Link
      href={href}
      data-reveal
      className={cn(
        className,
        "outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={className} data-reveal>
      {body}
    </div>
  );
}
