import {
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  DoorOpen,
  Hourglass,
  type LucideIcon,
  Package,
  Users,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/bookings/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardBookingRow, DashboardToday, RoomBoardRow } from "@/lib/data/dashboard";
import { toLocalMinutes } from "@/lib/datetime";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

const TODAY_ROWS = 6;

// Warna ikut DESIGN_SYSTEM Seksyen 2 dan 6: hijau kosong (free now), biru info (Reserved), kelabu penyelenggaraan
const ROOM_STATE_CLASSES: Record<RoomBoardRow["state"], string> = {
  free: "border-success/40 bg-success/15 text-success",
  in_use: "border-info/40 bg-info/15 text-info",
  maintenance: "border-status-cancelled/40 bg-status-cancelled/15 text-status-cancelled",
};
const ROOM_STATE_KEYS = { free: "roomFree", in_use: "roomInUse", maintenance: "roomMaintenance" } as const;

type DashboardTodayProps = { data: DashboardToday; user: Profile; now: Date };

// FR11.2 (PRD v2.28): bahagian Hari Ini di Dashboard Admin, gaya kaca DESIGN_SYSTEM Seksyen 19
export async function DashboardTodaySection({ data, user, now }: DashboardTodayProps) {
  const t = await getTranslations();
  const format = await getFormatter();
  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  const hour = Math.floor(toLocalMinutes(now) / 60);
  const greetingKey =
    hour < 12 ? "greetingMorning" : hour < 14 ? "greetingAfternoon" : hour < 19 ? "greetingEvening" : "greetingNight";

  const roomsFree = data.rooms?.filter((room) => room.state === "free").length ?? 0;
  const unitsOnLoan = data.equipments?.reduce((sum, item) => sum + (item.total - item.available), 0) ?? 0;
  const unitsOverdue = data.equipments?.reduce((sum, item) => sum + item.overdue, 0) ?? 0;

  return (
    <section aria-labelledby="today-heading" className="flex flex-col gap-4">
      <div className="glass flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between" data-reveal>
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">
            {format.dateTime(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
          <h2 id="today-heading" className="mt-1 text-xl font-semibold tracking-tight">
            {t(`dashboard.${greetingKey}`, { name: user.full_name })}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("dashboard.summary", { pending: data.pendingApprovals, today: data.todayBookings })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="h-7 gap-1.5 rounded-full px-3">
            <span className="size-1.5 rounded-full bg-rac-accent" aria-hidden />
            {t(`roles.${user.role}`)}
          </Badge>
          <Link href="/admin/approvals" className={buttonVariants()}>
            <ClipboardCheck aria-hidden />
            {t("dashboard.openApprovals")}
          </Link>
          <Link href="/calendar?view=day" className={buttonVariants({ variant: "outline" })}>
            <CalendarDays aria-hidden />
            {t("dashboard.openCalendar")}
          </Link>
        </div>
      </div>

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
        {data.rooms ? (
          <Kpi
            icon={DoorOpen}
            label={t("dashboard.kpiRoomsFree")}
            value={format.number(roomsFree)}
            count={roomsFree}
            help={t("dashboard.kpiRoomsFreeHelp", { total: data.rooms.length })}
            href="/calendar?view=day"
          />
        ) : (
          <Kpi
            icon={Package}
            label={t("dashboard.kpiOnLoan")}
            value={t("dashboard.kpiUnits", { count: unitsOnLoan })}
            help={t("dashboard.kpiOnLoanHelp", { overdue: unitsOverdue })}
            href="/admin/approvals?type=return"
            isAlert={unitsOverdue > 0}
          />
        )}
        <Kpi
          icon={Hourglass}
          label={t("dashboard.activeWaiting")}
          value={format.number(data.activeWaitingList)}
          count={data.activeWaitingList}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" data-reveal>
          <CardHeader>
            <CardTitle>{t("dashboard.todayListTitle")}</CardTitle>
            <CardDescription>{t("dashboard.todayListHelp", { count: data.todayList.length })}</CardDescription>
            <CardAction>
              <Link href="/calendar?view=day" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                {t("dashboard.viewDay")}
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            {data.todayList.length === 0 ? (
              <EmptyLine icon={CalendarDays}>{t("dashboard.todayEmpty")}</EmptyLine>
            ) : (
              <>
                <ul className="divide-y divide-border">
                  {data.todayList.slice(0, TODAY_ROWS).map((row) => (
                    <li key={row.id}>
                      <BookingLink row={row}>
                        <span className="w-[5.5rem] shrink-0 font-mono text-xs font-semibold tabular-nums sm:w-28 sm:text-[13px]">
                          {time(row.startAt)}–{time(row.endAt)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{row.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {[row.resources, row.requesterName].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <StatusBadge status={row.status} />
                      </BookingLink>
                    </li>
                  ))}
                </ul>
                {data.todayList.length > TODAY_ROWS && (
                  <p className="pt-3 text-xs text-muted-foreground">
                    {t("dashboard.moreResources", { count: data.todayList.length - TODAY_ROWS })}
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <Card data-reveal>
          <CardHeader>
            <CardTitle>{t("dashboard.pendingTitle")}</CardTitle>
            <CardDescription>
              {data.pendingApprovals === 0
                ? t("dashboard.kpiPendingHelp")
                : t("dashboard.pendingHelp", { shown: data.pendingList.length, total: data.pendingApprovals })}
            </CardDescription>
            <CardAction>
              <Link href="/admin/approvals" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                {t("dashboard.viewAll")}
              </Link>
            </CardAction>
          </CardHeader>
          <CardContent>
            {data.pendingList.length === 0 ? (
              <EmptyLine icon={ClipboardCheck}>{t("dashboard.pendingEmpty")}</EmptyLine>
            ) : (
              <ul className="divide-y divide-border">
                {data.pendingList.map((row) => (
                  <li key={row.id}>
                    <BookingLink row={row}>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="shrink-0 font-mono text-[13px] font-semibold">{row.reference}</span>
                          <span className="truncate font-medium">{row.title}</span>
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[row.requesterName, row.department].filter(Boolean).join(" · ")}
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

      <Card data-reveal>
        <CardHeader>
          <CardTitle>{t(data.rooms ? "dashboard.roomBoardTitle" : "dashboard.equipmentBoardTitle")}</CardTitle>
          <CardDescription>{t("dashboard.boardHelp", { count: data.maintenanceResources.length })}</CardDescription>
          <CardAction>
            <Link href="/admin/resources" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              {t("dashboard.manageResources")}
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          {data.rooms && (
            <ResourceGrid isEmpty={data.rooms.length === 0} emptyText={t("dashboard.boardEmpty")}>
              {data.rooms.map((room) => (
                <li key={room.id} className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-muted/40 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-[13px] font-semibold">{room.code}</span>
                    <Badge variant="outline" className={ROOM_STATE_CLASSES[room.state]}>
                      {t(`dashboard.${ROOM_STATE_KEYS[room.state]}`)}
                    </Badge>
                  </div>
                  <p className="truncate text-sm font-medium">{room.name}</p>
                  <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <Users aria-hidden className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {[t("dashboard.capacity", { count: room.capacity }), room.facilities.slice(0, 2).join(", ")]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </p>
                  {room.state !== "maintenance" && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {room.until
                        ? t("dashboard.until", { time: time(room.until) })
                        : room.nextStart
                          ? t("dashboard.nextAt", { time: time(room.nextStart) })
                          : t("dashboard.noNext")}
                    </p>
                  )}
                </li>
              ))}
            </ResourceGrid>
          )}
          {data.equipments && (
            <ResourceGrid isEmpty={data.equipments.length === 0} emptyText={t("dashboard.boardEmpty")}>
              {data.equipments.map((item) => (
                <li key={item.id} className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-medium">{item.name}</span>
                    {item.status !== "active" && (
                      <Badge variant="outline" className={ROOM_STATE_CLASSES.maintenance}>
                        {t(`resourceStatus.${item.status}`)}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t("dashboard.unitsAvailable", { available: item.available, total: item.total })}
                  </p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${item.total > 0 ? (item.available / item.total) * 100 : 0}%` }}
                    />
                  </div>
                  {item.overdue > 0 && (
                    <p className="text-xs font-medium text-warning">
                      {t("resourcesPage.overdueUnits", { count: item.overdue })}
                    </p>
                  )}
                </li>
              ))}
            </ResourceGrid>
          )}
        </CardContent>
      </Card>
    </section>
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
      <span className="flex items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
        <span className="flex min-w-0 items-center gap-2">
          <Icon aria-hidden className={cn("size-4 shrink-0", isAlert && "text-warning")} />
          <span className="truncate">{label}</span>
        </span>
        {href && (
          <ArrowUpRight
            aria-hidden
            className="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        )}
      </span>
      <span className="text-3xl font-semibold tracking-tight tabular-nums" data-count={count}>
        {value}
      </span>
      {help && <span className="truncate text-xs text-muted-foreground">{help}</span>}
    </>
  );
  const className = "glass group flex min-w-0 flex-col gap-2 p-4";
  return href ? (
    <Link
      href={href}
      data-reveal
      className={cn(className, "outline-none focus-visible:ring-3 focus-visible:ring-ring/50")}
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
function BookingLink({ row, children }: { row: DashboardBookingRow; children: ReactNode }) {
  return (
    <Link
      href={`/bookings/${row.id}`}
      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 text-sm outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-4"
    >
      {children}
    </Link>
  );
}

function ResourceGrid({ isEmpty, emptyText, children }: { isEmpty: boolean; emptyText: string; children: ReactNode }) {
  if (isEmpty) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">{children}</ul>;
}

function EmptyLine({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
      <Icon aria-hidden className="size-4 shrink-0" />
      {children}
    </p>
  );
}
