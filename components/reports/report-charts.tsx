import { getFormatter, getTranslations } from "next-intl/server";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { BookingStatus } from "@/lib/constants";
import type {
  ApprovalTrendPoint,
  BusyHeatmap,
  TrendPoint,
} from "@/lib/data/reports";
import { minutesToTimeLabel } from "@/lib/datetime";
import { cn } from "@/lib/utils";

// PRD v2.32 (FR10.2). SVG dan div sendiri, tiada pustaka carta. Setiap carta ada jadual sr-only
// dan label bertulis, jadi warna bukan satu-satunya petunjuk (DESIGN_SYSTEM Seksyen 6).

// Susunan segmen dari bawah: selesai, diluluskan, menunggu, ditolak, dibatalkan
const STACK_ORDER: BookingStatus[] = [
  "completed",
  "approved",
  "pending",
  "rejected",
  "cancelled",
];
const SEGMENT_CLASSES: Record<BookingStatus, string> = {
  completed: "bg-status-completed",
  approved: "bg-status-approved",
  pending: "bg-status-pending",
  rejected: "bg-status-rejected",
  cancelled: "bg-status-cancelled",
};

async function monthFormatter() {
  const format = await getFormatter();
  return (month: string, style: "short" | "long") => {
    const [year, monthNumber] = month.split("-").map(Number);
    return format.dateTime(new Date(Date.UTC(year, monthNumber - 1, 15)), {
      month: style,
      year: style === "long" ? "numeric" : undefined,
    });
  };
}

function MonthAxis({
  months,
  label,
}: {
  months: string[];
  label: (month: string) => string;
}) {
  return (
    <div className="mt-2 flex gap-0.5 text-xs text-muted-foreground" aria-hidden>
      {months.map((month) => (
        <span key={month} className="flex-1 text-center">
          {label(month)}
        </span>
      ))}
    </div>
  );
}

export async function StatusTrendChart({ data }: { data: TrendPoint[] }) {
  const t = await getTranslations();
  const format = await getFormatter();
  const monthLabel = await monthFormatter();
  const max = Math.max(1, ...data.map((point) => point.count));
  const shownStatuses = STACK_ORDER.filter((status) =>
    data.some((point) => point.byStatus[status] > 0),
  );

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {shownStatuses.map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span
              className={cn("size-2.5 rounded-sm", SEGMENT_CLASSES[status])}
              aria-hidden
            />
            {t(`status.${status}`)}
          </li>
        ))}
      </ul>
      <div
        className="flex h-48 items-end gap-0.5 border-b border-border"
        aria-hidden
      >
        {data.map((point) => (
          <Tooltip key={point.month}>
            <TooltipTrigger
              render={
                <div className="flex h-full flex-1 flex-col items-center justify-end px-2 sm:px-4">
                  <span className="mb-1 text-xs font-medium tabular-nums text-muted-foreground">
                    {point.count > 0 ? format.number(point.count) : ""}
                  </span>
                  <div
                    data-reveal="bar"
                    className="flex w-full max-w-12 flex-col-reverse gap-0.5 overflow-hidden rounded-t"
                    style={{ height: `${(point.count / max) * 85}%` }}
                  >
                    {STACK_ORDER.filter(
                      (status) => point.byStatus[status] > 0,
                    ).map((status) => (
                      <div
                        key={status}
                        className={SEGMENT_CLASSES[status]}
                        style={{ flexGrow: point.byStatus[status], flexBasis: 0 }}
                      />
                    ))}
                  </div>
                </div>
              }
            />
            <TooltipContent>
              <p className="font-medium">
                {t("reports.barLabel", {
                  month: monthLabel(point.month, "long"),
                  count: point.count,
                })}
              </p>
              {STACK_ORDER.filter((status) => point.byStatus[status] > 0).map(
                (status) => (
                  <p key={status} className="tabular-nums">
                    {t(`status.${status}`)}: {point.byStatus[status]}
                  </p>
                ),
              )}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <MonthAxis
        months={data.map((point) => point.month)}
        label={(month) => monthLabel(month, "short")}
      />
      <table className="sr-only">
        <caption>{t("reports.trend")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("reports.colMonth")}</th>
            <th scope="col">{t("reports.totalBookings")}</th>
            {STACK_ORDER.map((status) => (
              <th key={status} scope="col">
                {t(`status.${status}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((point) => (
            <tr key={point.month}>
              <th scope="row">{monthLabel(point.month, "long")}</th>
              <td>{point.count}</td>
              {STACK_ORDER.map((status) => (
                <td key={status}>{point.byStatus[status]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Satu hue (primary), cerah ke gelap. Tahap 0 = tiada tempahan.
const HEAT_LEVELS = [
  "bg-muted",
  "bg-primary/20",
  "bg-primary/40",
  "bg-primary/65",
  "bg-primary/90 text-primary-foreground",
];
const heatLevel = (value: number, max: number) =>
  value === 0 ? 0 : Math.max(1, Math.ceil((value / max) * 4));

export async function BusyHeatmapChart({ data }: { data: BusyHeatmap }) {
  const t = await getTranslations("reports");
  const format = await getFormatter();
  const max = Math.max(1, ...data.cells.flat());
  const hours = data.cells[0]?.length ?? 0;
  // 5 Januari 2026 ialah hari Isnin
  const dayLabel = (day: number, style: "short" | "long") =>
    format.dateTime(new Date(Date.UTC(2026, 0, 5 + day, 4)), { weekday: style });
  const hourLabel = (hour: number) =>
    minutesToTimeLabel((data.startHour + hour) * 60);
  const isEmpty = data.cells.flat().every((value) => value === 0);

  if (isEmpty) {
    return <p className="text-sm text-muted-foreground">{t("noData")}</p>;
  }

  return (
    <div>
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `auto repeat(${hours}, minmax(0, 1fr))` }}
        aria-hidden
      >
        <span />
        {Array.from({ length: hours }, (_, hour) => (
          <span
            key={hour}
            className="text-center text-[11px] text-muted-foreground tabular-nums"
          >
            <span className="sm:hidden">{hourLabel(hour).slice(0, 2)}</span>
            <span className="hidden sm:inline">{hourLabel(hour)}</span>
          </span>
        ))}
        {data.cells.map((row, day) => (
          <div key={day} className="contents">
            <span className="flex items-center pr-2 text-xs text-muted-foreground">
              {dayLabel(day, "short")}
            </span>
            {row.map((value, hour) => (
              <Tooltip key={hour}>
                <TooltipTrigger
                  render={
                    <div
                      className={cn(
                        "flex h-9 items-center justify-center rounded-md text-xs font-medium tabular-nums",
                        HEAT_LEVELS[heatLevel(value, max)],
                      )}
                    >
                      {value > 0 ? value : ""}
                    </div>
                  }
                />
                <TooltipContent>
                  {t("heatmapCell", {
                    day: dayLabel(day, "long"),
                    from: hourLabel(hour),
                    to: hourLabel(hour + 1),
                    count: value,
                  })}
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
        <span>{t("heatmapLess")}</span>
        {HEAT_LEVELS.map((level) => (
          <span
            key={level}
            className={cn("size-3 rounded-sm", level)}
            aria-hidden
          />
        ))}
        <span>{t("heatmapMore")}</span>
      </div>
      <table className="sr-only">
        <caption>{t("heatmapTitle")}</caption>
        <thead>
          <tr>
            <td />
            {Array.from({ length: hours }, (_, hour) => (
              <th key={hour} scope="col">
                {hourLabel(hour)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.cells.map((row, day) => (
            <tr key={day}>
              <th scope="row">{dayLabel(day, "long")}</th>
              {row.map((value, hour) => (
                <td key={hour}>{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function ApprovalTrendChart({
  data,
}: {
  data: ApprovalTrendPoint[];
}) {
  const t = await getTranslations("reports");
  const format = await getFormatter();
  const monthLabel = await monthFormatter();
  const hours = (value: number) =>
    t("hours", { value: format.number(value, { maximumFractionDigits: 1 }) });
  const percent = (value: number) =>
    format.number(value, { style: "percent", maximumFractionDigits: 1 });

  return (
    <div className="flex flex-col gap-6">
      <LinePanel
        title={t("approvalSeries")}
        points={data.map((point) => ({
          month: point.month,
          value: point.averageHours,
        }))}
        formatValue={hours}
        monthLabel={monthLabel}
        noData={t("noData")}
        maxLabel={t("chartMax")}
      />
      <LinePanel
        title={t("conflictSeries")}
        points={data.map((point) => ({
          month: point.month,
          value: point.conflictRate,
        }))}
        formatValue={percent}
        monthLabel={monthLabel}
        noData={t("noData")}
        maxLabel={t("chartMax")}
      />
    </div>
  );
}

// Satu siri setiap panel (tiada dua paksi). Bulan tanpa data memutuskan garisan.
function LinePanel({
  title,
  points,
  formatValue,
  monthLabel,
  noData,
  maxLabel,
}: {
  title: string;
  maxLabel: string;
  points: { month: string; value: number | null }[];
  formatValue: (value: number) => string;
  monthLabel: (month: string, style: "short" | "long") => string;
  noData: string;
}) {
  const values = points.flatMap((point) =>
    point.value === null ? [] : [point.value],
  );
  const max = Math.max(...values, 0);
  const latest = [...points].reverse().find((point) => point.value !== null);
  const x = (index: number) => ((index + 0.5) / points.length) * 100;
  // Ruang 10% atas dan bawah supaya titik tidak terpotong
  const y = (value: number) => (max === 0 ? 90 : 90 - (value / max) * 80);

  // Pecah kepada garisan berterusan
  const runs: string[] = [];
  let current: string[] = [];
  points.forEach((point, index) => {
    if (point.value === null) {
      if (current.length > 1) runs.push(current.join(" "));
      current = [];
      return;
    }
    current.push(`${x(index)},${y(point.value)}`);
  });
  if (current.length > 1) runs.push(current.join(" "));

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium">{title}</h3>
        <span className="text-sm font-semibold tabular-nums">
          {latest && latest.value !== null ? formatValue(latest.value) : noData}
        </span>
      </div>
      {/* Nilai garis putus-putus (maksimum) di luar kawasan plot supaya tidak bertindih titik */}
      <p className="text-[11px] text-muted-foreground tabular-nums" aria-hidden>
        {values.length > 0 ? `${maxLabel}: ${formatValue(max)}` : "\u00A0"}
      </p>
      <div className="relative h-24 border-b border-border" aria-hidden>
        <div className="absolute inset-x-0 top-[10%] border-t border-dashed border-border" />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {runs.map((run) => (
            <polyline
              key={run}
              points={run}
              fill="none"
              className="stroke-primary"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {points.map((point, index) =>
          point.value === null ? null : (
            <Tooltip key={point.month}>
              <TooltipTrigger
                render={
                  <div
                    className="absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                    style={{ left: `${x(index)}%`, top: `${y(point.value)}%` }}
                  >
                    <span className="size-2.5 rounded-full bg-primary ring-2 ring-card" />
                  </div>
                }
              />
              <TooltipContent>
                {monthLabel(point.month, "long")}: {formatValue(point.value)}
              </TooltipContent>
            </Tooltip>
          ),
        )}
      </div>
      <MonthAxis
        months={points.map((point) => point.month)}
        label={(month) => monthLabel(month, "short")}
      />
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {points.map((point) => (
            <tr key={point.month}>
              <th scope="row">{monthLabel(point.month, "long")}</th>
              <td>{point.value === null ? noData : formatValue(point.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
