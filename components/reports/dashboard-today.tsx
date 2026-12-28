import {
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  Hourglass,
  type LucideIcon,
  Package,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/bookings/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardBookingRow, DashboardToday } from "@/lib/data/dashboard";
import { toLocalMinutes } from "@/lib/datetime";
import { cn } from "@/lib/utils";

const TODAY_ROWS = 6;

type DashboardTodayProps = { data: DashboardToday };

// Salam di kepala halaman Dashboard ikut waktu tempatan
export function greetingKey(now: Date) {
  const hour = Math.floor(toLocalMinutes(now) / 60);
  if (hour < 12) return "dashboard.greetingMorning";
  if (hour < 14) return "dashboard.greetingAfternoon";
  if (hour < 19) return "dashboard.greetingEvening";
  return "dashboard.greetingNight";
}

// FR11.2 (PRD v2.29): bahagian Hari Ini di Dashboard Admin, gaya kaca DESIGN_SYSTEM Seksyen 19
export async function DashboardTodaySection({ data }: DashboardTodayProps) {
  const t = await getTranslations();
  const format = await getFormatter();
  const time = (iso: string) =>
    format.dateTime(new Date(iso), {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });

  const rooms = data.roomStates;
  const units = data.unitStates;
  const roomsTotal = rooms ? rooms.free + rooms.inUse + rooms.maintenance : 0;
  const unitsOnLoan = units ? units.onLoan + units.overdue : 0;

  // Warna keadaan ikut DESIGN_SYSTEM Seksyen 2 dan 6; label dan bilangan sentiasa bertulis di legenda
  const segments: DonutSegment[] = rooms
    ? [
        {
          key: "free",
          label: t("dashboard.roomFree"),
          value: rooms.free,
          className: "stroke-success",
          dotClass: "bg-success",
        },
        {
          key: "inUse",
          label: t("dashboard.roomInUse"),
          value: rooms.inUse,
          className: "stroke-info",
          dotClass: "bg-info",
        },
        {
          key: "maint",
          label: t("dashboard.roomMaintenance"),
          value: rooms.maintenance,
          className: "stroke-status-cancelled",
          dotClass: "bg-status-cancelled",
        },
      ]
    : units
      ? [
          {
            key: "free",
            label: t("dashboard.unitsFree"),
            value: units.available,
            className: "stroke-success",
            dotClass: "bg-success",
          },
          {
            key: "loan",
            label: t("dashboard.unitsOnLoan"),
            value: units.onLoan,
            className: "stroke-info",
            dotClass: "bg-info",
          },
          {
            key: "late",
            label: t("dashboard.unitsOverdue"),
            value: units.overdue,
            className: "stroke-warning",
            dotClass: "bg-warning",
          },
          {
            key: "maint",
            label: t("dashboard.unitsMaintenance"),
            value: units.maintenance,
            className: "stroke-status-cancelled",
            dotClass: "bg-status-cancelled",
          },
        ]
      : [];

  return (
    <section aria-labelledby="today-heading" className="flex flex-col gap-4">
      <h2 id="today-heading" className="sr-only">
        {t("dashboard.todayHeading")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={ClipboardCheck}
          label={t("dashboard.kpiPending")}
          value={format.number(data.pendingApprovals)}
          count={data.pendingApprovals}
          help={t("dashboard.kpiPendingHelp")}
          href="/admin/approvals"
          isAlert={data.pendingApprovals > 0}
        />
        <Kpi
          icon={CalendarClock}
          label={t("dashboard.todayBookings")}
          value={format.number(data.todayBookings)}
          count={data.todayBookings}
          help={t("dashboard.todayListHelp", { count: data.todayBookings })}
          href="/calendar?view=day"
        />
        {rooms ? (
          <Kpi
            icon={DoorOpen}
            label={t("dashboard.kpiRoomsFree")}
            value={format.number(rooms.free)}
            count={rooms.free}
            help={t("dashboard.kpiRoomsFreeHelp", { total: roomsTotal })}
            href="/calendar?view=day"
          />
        ) : (
          <Kpi
            icon={Package}
            label={t("dashboard.kpiOnLoan")}
            value={t("dashboard.kpiUnits", { count: unitsOnLoan })}
            help={t("dashboard.kpiOnLoanHelp", {
              overdue: units?.overdue ?? 0,
            })}
            href="/admin/approvals?type=return"
            isAlert={(units?.overdue ?? 0) > 0}
          />
        )}
        <Kpi
          icon={Hourglass}
          label={t("dashboard.activeWaiting")}
          value={format.number(data.activeWaitingList)}
          count={data.activeWaitingList}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card data-reveal>
          <CardHeader>
            <CardTitle>
              {t(
                rooms
                  ? "dashboard.roomBoardTitle"
                  : "dashboard.equipmentBoardTitle",
              )}
            </CardTitle>
            <CardDescription>
              {t("dashboard.boardHelp", {
                count: data.maintenanceResources.length,
              })}
            </CardDescription>
            <CardAction>
              <Link
                href="/admin/resources"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t("dashboard.manageResources")}
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            <StateDonut
              segments={segments}
              centerValue={
                rooms
                  ? `${rooms.free}/${roomsTotal}`
                  : `${units?.available ?? 0}`
              }
              centerLabel={t(
                rooms
                  ? "dashboard.donutRoomsCenter"
                  : "dashboard.donutUnitsCenter",
              )}
              formatCount={(value) => format.number(value)}
            />
          </CardContent>
        </Card>

        <Card data-reveal>
          <CardHeader>
            <CardTitle>{t("dashboard.todayListTitle")}</CardTitle>
            <CardDescription>
              {t("dashboard.todayListHelp", { count: data.todayList.length })}
            </CardDescription>
            <CardAction>
              <Link
                href="/calendar?view=day"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t("dashboard.viewDay")}
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            {data.todayList.length === 0 ? (
              <EmptyLine icon={CalendarDays}>
                {t("dashboard.todayEmpty")}
              </EmptyLine>
            ) : (
              <>
                <ul className="divide-y divide-border">
                  {data.todayList.slice(0, TODAY_ROWS).map((row) => (
                    <li key={row.id}>
                      <BookingLink row={row}>
                        <span className="w-[5.5rem] shrink-0 font-mono text-xs font-semibold tabular-nums">
                          {time(row.startAt)}–{time(row.endAt)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">
                            {row.title}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[row.resources, row.requesterName]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <StatusBadge status={row.status} />
                      </BookingLink>
                    </li>
                  ))}
                </ul>
                {data.todayList.length > TODAY_ROWS && (
                  <p className="pt-3 text-xs text-muted-foreground">
                    {t("dashboard.moreResources", {
                      count: data.todayList.length - TODAY_ROWS,
                    })}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 xl:col-span-1" data-reveal>
          <CardHeader>
            <CardTitle>{t("dashboard.pendingTitle")}</CardTitle>
            <CardDescription>
              {data.pendingApprovals === 0
                ? t("dashboard.kpiPendingHelp")
                : t("dashboard.pendingHelp", {
                    shown: data.pendingList.length,
                    total: data.pendingApprovals,
                  })}
            </CardDescription>
            <CardAction>
              <Link
                href="/admin/approvals"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                {t("dashboard.viewAll")}
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            {data.pendingList.length === 0 ? (
              <EmptyLine icon={ClipboardCheck}>
                {t("dashboard.pendingEmpty")}
              </EmptyLine>
            ) : (
              <ul className="divide-y divide-border">
                {data.pendingList.map((row) => (
                  <li key={row.id}>
                    <BookingLink row={row}>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="shrink-0 font-mono text-[13px] font-semibold">
                            {row.reference}
                          </span>
                          <span className="truncate font-medium">
                            {row.title}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[row.requesterName, row.department]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span className="block text-xs text-muted-foreground tabular-nums">
                          {dateTime(row.startAt)}
                        </span>
                      </span>
                    </BookingLink>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

type DonutSegment = {
  key: string;
  label: string;
  value: number;
  className: string;
  dotClass: string;
};

const DONUT_RADIUS = 40;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
const DONUT_GAP = 1.5; // jurang antara segmen, unit viewBox

// Donut SVG tanpa pustaka carta. Legenda bertulis membawa label dan bilangan, jadi warna bukan satu-satunya petunjuk.
function StateDonut({
  segments,
  centerValue,
  centerLabel,
  formatCount,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
  formatCount: (value: number) => string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const visible = segments.filter((segment) => segment.value > 0);
  const gap = visible.length > 1 ? DONUT_GAP : 0;
  let offset = 0;

  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-4 @[19.5rem]:flex-row">
        <div className="relative size-32 shrink-0">
          <svg
            viewBox="0 0 100 100"
            className="size-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="50"
              cy="50"
              r={DONUT_RADIUS}
              fill="none"
              strokeWidth="12"
              className="stroke-muted"
            />
            {total > 0 &&
              visible.map((segment) => {
                const length = (segment.value / total) * DONUT_CIRCUMFERENCE;
                const dash = Math.max(0, length - gap);
                const circle = (
                  <circle
                    key={segment.key}
                    cx="50"
                    cy="50"
                    r={DONUT_RADIUS}
                    fill="none"
                    strokeWidth="12"
                    className={segment.className}
                    strokeDasharray={`${dash} ${DONUT_CIRCUMFERENCE - dash}`}
                    strokeDashoffset={-offset}
                  >
                    <title>{`${segment.label}: ${formatCount(segment.value)}`}</title>
                  </circle>
                );
                offset += length;
                return circle;
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {centerValue}
            </span>
            <span className="text-xs text-muted-foreground">{centerLabel}</span>
          </div>
        </div>
        <ul className="flex w-full min-w-0 flex-col gap-2.5">
          {segments.map((segment) => (
            <li key={segment.key} className="flex items-center gap-2.5 text-sm">
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  segment.dotClass,
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1 leading-snug">
                {segment.label}
              </span>
              <span className="font-medium tabular-nums">
                {formatCount(segment.value)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  count,
  help,
  href,
  isAlert = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  // Nilai mentah untuk animasi kira naik (data-count)
  count?: number;
  help?: string;
  href?: string;
  isAlert?: boolean;
}) {
  const body = (
    <>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          isAlert ? "bg-warning/15 text-warning" : "bg-primary/10 text-primary",
        )}
        aria-hidden
      >
        <Icon className="size-[18px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-sm font-medium leading-snug text-muted-foreground">
          {label}
        </span>
        <span
          className="text-3xl font-semibold tracking-tight tabular-nums"
          data-count={count}
        >
          {value}
        </span>
        {help && (
          <span className="truncate text-xs text-muted-foreground">{help}</span>
        )}
      </span>
    </>
  );
  const className = "glass flex min-w-0 items-start gap-3 p-4";
  return href ? (
    <Link
      href={href}
      data-reveal
      className={cn(
        className,
        "outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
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

// Admin boleh buka butiran tempahan (FR3.5)
function BookingLink({
  row,
  children,
}: {
  row: DashboardBookingRow;
  children: ReactNode;
}) {
  return (
    <Link
      href={`/bookings/${row.id}`}
      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-4"
    >
      {children}
    </Link>
  );
}

function EmptyLine({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
      <Icon aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}
