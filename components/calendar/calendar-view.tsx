"use client";

import { CircleAlert, Info, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { StatusBadge } from "@/components/bookings/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ACTIVE_BOOKING_STATUSES, isAdminRole, type Role } from "@/lib/constants";
import {
  type CalendarScope,
  type CalendarView as View,
  calendarHref,
  formatCalendarScope,
  visibleDays,
} from "@/lib/calendar-view";
import type { LocalDate } from "@/lib/datetime";
import type { CalendarEvent } from "@/lib/types";

import { CalendarToolbar } from "./calendar-toolbar";
import { MonthGrid } from "./month-grid";
import { TimeGrid } from "./time-grid";
import type { CalendarResourceOption } from "./types";
import { useNow } from "./use-now";

type CalendarViewProps = {
  view: View;
  isViewExplicit: boolean;
  date: LocalDate;
  today: LocalDate;
  nowIso: string;
  scope: CalendarScope;
  selected: CalendarResourceOption | null; // null bila skop Semua bilik
  resources: CalendarResourceOption[];
  events: CalendarEvent[];
  viewerRole: Role;
};

const MOBILE_QUERY = "(max-width: 767px)";

export function CalendarView({
  view,
  isViewExplicit,
  date,
  today,
  nowIso,
  scope,
  selected,
  resources,
  events,
  viewerRole,
}: CalendarViewProps) {
  const t = useTranslations();
  const router = useRouter();
  const now = useNow(nowIso);
  const rooms = resources.filter((option) => option.ref.type === "room");

  // FR6.6: mobile 360px auto guna Day view jika pengguna belum pilih paparan
  useEffect(() => {
    if (!isViewExplicit && view !== "day" && window.matchMedia(MOBILE_QUERY).matches) {
      router.replace(calendarHref("day", date, scope));
    }
  }, [isViewExplicit, view, date, scope, router]);

  return (
    <div className="relative flex flex-col gap-4">
      <CalendarToolbar view={view} date={date} today={today} scope={scope} resources={resources} />

      {selected && selected.status !== "active" && (
        <Alert className="border-warning/40 bg-warning/10">
          <CircleAlert aria-hidden />
          <AlertTitle>{t("calendar.notBookableTitle")}</AlertTitle>
          <AlertDescription>
            {t("calendar.notBookable", { status: t(`resourceStatus.${selected.status}`) })}
          </AlertDescription>
        </Alert>
      )}

      {(isAdminRole(viewerRole) || scope.type !== "room") && (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {isAdminRole(viewerRole)
            ? t("calendar.adminNote")
            : scope.type === "equipment"
              ? t("calendar.equipmentNote")
              : t("calendar.allRoomsNote")}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2" aria-label={t("calendar.legend")} role="group">
        {ACTIVE_BOOKING_STATUSES.map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
        {/* FR8.6 (PRD v2.26): warna blok tempoh penyelenggaraan */}
        <span className="inline-flex h-5 items-center rounded-4xl border border-status-expired/40 bg-status-expired/15 px-2 text-xs font-medium text-status-expired">
          {t("calendar.maintenance")}
        </span>
        {viewerRole === "staff" && (
          <span className="inline-flex h-5 items-center gap-1 rounded-4xl bg-primary px-2 text-xs font-medium text-primary-foreground">
            <UserRound className="size-3" aria-hidden />
            {t("calendar.myBooking")}
          </span>
        )}
      </div>

      {/* Grid baharu muncul dengan pudar + naik sedikit bila tukar tempoh, paparan atau resource */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={`${view}:${date}:${formatCalendarScope(scope)}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: "easeOut" } }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
        >
          {view === "month" ? (
            <MonthGrid
              days={visibleDays("month", date)}
              monthKey={date.slice(0, 7)}
              today={today}
              events={events}
              scope={scope}
              rooms={rooms}
            />
          ) : (
            <TimeGrid
              days={visibleDays(view, date)}
              today={today}
              now={now}
              events={events}
              scope={scope}
              selected={selected}
              rooms={rooms}
              viewerRole={viewerRole}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
