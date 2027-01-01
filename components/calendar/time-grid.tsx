"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isAdminRole, type Role, TIME_STEP_MINUTES } from "@/lib/constants";
import {
  type CalendarScope,
  calendarHref,
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  newBookingHref,
  slotStartMinutes,
} from "@/lib/calendar-view";
import {
  type LocalDate,
  localDateToDisplayDate,
  localToInstant,
  minutesToTimeLabel,
  toLocalMinutes,
} from "@/lib/datetime";
import { MAINTENANCE_BLOCK_CLASS, OWN_BLOCK_CLASS, STATUS_BLOCK_CLASSES, STATUS_BORDER_CLASSES } from "@/lib/status-styles";
import type { CalendarEvent, ResourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";

import { EventPopoverBody } from "./event-popover";
import { layoutDayEvents } from "./event-layout";
import { formatTimeRange } from "./format";
import { RoomChooserDialog, type RoomChooserSlot } from "./room-chooser-dialog";
import type { CalendarResourceOption } from "./types";

// DESIGN_SYSTEM Section 7: grid 08:00 hingga 17:00, slot 30 minit
const SLOT_HEIGHT_PX = 28;
const MINUTE_PX = SLOT_HEIGHT_PX / TIME_STEP_MINUTES;
const GRID_HEIGHT_PX = (DAY_END_MINUTES - DAY_START_MINUTES) * MINUTE_PX;
// Termasuk label akhir 17:00 di bawah grid
const HOUR_MARKS = [...slotStartMinutes().filter((minutes) => minutes % 60 === 0), DAY_END_MINUTES];
const TIME_AXIS_REM = 3.5;
const WEEK_COLUMN_MIN_PX = 100;
const ROOM_COLUMN_MIN_PX = 128;
const DEFAULT_SLOT_MINUTES = 60;

type TimeGridProps = {
  days: LocalDate[];
  today: LocalDate;
  now: Date;
  events: CalendarEvent[];
  scope: CalendarScope;
  selected: CalendarResourceOption | null;
  rooms: CalendarResourceOption[];
  viewerRole: Role;
};

// Satu lajur = satu hari (Week, atau Day untuk satu sumber) atau satu bilik (Day untuk Semua bilik)
type GridColumn = { key: string; day: LocalDate; room: CalendarResourceOption | null };

// blockLabel: kod bilik pada blok Week; popoverLabel: nama penuh bilik dalam popover
type EventTarget = { ref: ResourceRef; bookable: boolean; blockLabel: string | null; popoverLabel: string | null };

export function TimeGrid({ days, today, now, events, scope, selected, rooms, viewerRole }: TimeGridProps) {
  const t = useTranslations("calendar");
  const router = useRouter();
  const [chooserSlot, setChooserSlot] = useState<RoomChooserSlot | null>(null);
  const [isChooserOpen, setIsChooserOpen] = useState(false);

  const isAllRooms = scope.type === "rooms";
  const columns: GridColumn[] =
    isAllRooms && days.length === 1
      ? rooms.map((room) => ({ key: room.ref.id, day: days[0], room }))
      : days.map((day) => ({ key: day, day, room: null }));
  const isRoomColumns = columns.some((column) => column.room !== null);
  const columnMinPx = isRoomColumns ? ROOM_COLUMN_MIN_PX : columns.length > 1 ? WEEK_COLUMN_MIN_PX : 0;
  const roomById = new Map(rooms.map((room) => [room.ref.id, room]));

  // Blok dalam Semua bilik milik bilik masing-masing; selainnya milik sumber yang dipilih
  function targetOf(event: CalendarEvent): EventTarget {
    if (scope.type !== "rooms") {
      return { ref: scope, bookable: selected?.status === "active", blockLabel: null, popoverLabel: null };
    }
    const room = roomById.get(event.resourceId);
    return {
      ref: room?.ref ?? { type: "room", id: event.resourceId },
      bookable: room?.status === "active",
      blockLabel: isRoomColumns ? null : (room?.shortLabel ?? null),
      popoverLabel: room?.label ?? null,
    };
  }

  // FR6.3 / FR6.4: hanya Staff boleh klik slot kosong. Admin tidak.
  function slotActionFor(column: GridColumn): ((startMinutes: number) => void) | null {
    if (viewerRole !== "staff") return null;
    const bookTarget = column.room ?? (scope.type !== "rooms" ? selected : null);
    if (bookTarget) {
      if (bookTarget.status !== "active") return null;
      return (startMinutes) =>
        router.push(
          newBookingHref({
            date: column.day,
            startMinutes,
            endMinutes: Math.min(startMinutes + DEFAULT_SLOT_MINUTES, DAY_END_MINUTES),
            resource: bookTarget.ref,
          }),
        );
    }
    return (startMinutes) => {
      setChooserSlot({ day: column.day, startMinutes, endMinutes: Math.min(startMinutes + DEFAULT_SLOT_MINUTES, DAY_END_MINUTES) });
      setIsChooserOpen(true);
    };
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <div
        className="grid"
        style={{
          gridTemplateColumns: `${TIME_AXIS_REM}rem repeat(${columns.length}, minmax(${columnMinPx}px, 1fr))`,
          minWidth: `calc(${TIME_AXIS_REM}rem + ${columns.length * columnMinPx}px)`,
        }}
      >
        <div className="border-b border-border" />
        {columns.map((column) =>
          column.room ? (
            <Link
              key={column.key}
              href={calendarHref("day", column.day, column.room.ref)}
              aria-label={t("roomColumn", { name: column.room.label })}
              className="flex flex-col items-center justify-center gap-0.5 border-b border-l border-border px-1 py-2 text-center outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
            >
              <span className="text-sm font-semibold">{column.room.shortLabel}</span>
              <span className="truncate text-xs text-muted-foreground">
                {column.room.status === "active"
                  ? t("capacity", { count: column.room.capacity ?? 0 })
                  : <RoomStatusLabel status={column.room.status} />}
              </span>
            </Link>
          ) : (
            <DayHeader key={column.key} day={column.day} isToday={column.day === today} isWeek={columns.length > 1} scope={scope} />
          ),
        )}

        <div className="relative" style={{ height: GRID_HEIGHT_PX }} aria-hidden>
          {HOUR_MARKS.map((minutes) => (
            <span
              key={minutes}
              className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground first:translate-y-0 last:-translate-y-full"
              style={{ top: (minutes - DAY_START_MINUTES) * MINUTE_PX }}
            >
              {minutesToTimeLabel(minutes)}
            </span>
          ))}
        </div>

        {columns.map((column) => (
          <DayColumn
            key={column.key}
            day={column.day}
            isToday={column.day === today}
            now={now}
            events={column.room ? events.filter((event) => event.resourceId === column.room?.ref.id) : events}
            slotLabelPrefix={column.room?.shortLabel ?? null}
            onSlot={slotActionFor(column)}
            targetOf={targetOf}
            viewerRole={viewerRole}
          />
        ))}
      </div>

      {chooserSlot && (
        <RoomChooserDialog
          open={isChooserOpen}
          onOpenChange={setIsChooserOpen}
          slot={chooserSlot}
          rooms={rooms}
          events={events}
        />
      )}
    </div>
  );
}

function RoomStatusLabel({ status }: { status: CalendarResourceOption["status"] }) {
  const t = useTranslations("resourceStatus");
  return <>{t(status)}</>;
}

function DayHeader({ day, isToday, isWeek, scope }: { day: LocalDate; isToday: boolean; isWeek: boolean; scope: CalendarScope }) {
  const t = useTranslations("calendar");
  const format = useFormatter();
  const display = localDateToDisplayDate(day);

  return (
    <Link
      href={calendarHref("day", day, scope)}
      aria-label={t("dayView", { date: format.dateTime(display, { dateStyle: "full" }) })}
      className="flex flex-col items-center gap-0.5 border-b border-l border-border py-2 text-center outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <span className="text-xs text-muted-foreground">{format.dateTime(display, { weekday: isWeek ? "short" : "long" })}</span>
      <span
        className={cn(
          "flex size-7 items-center justify-center rounded-full text-sm font-semibold",
          isToday && "bg-primary text-primary-foreground",
        )}
      >
        {format.dateTime(display, { day: "numeric" })}
      </span>
    </Link>
  );
}

type DayColumnProps = {
  day: LocalDate;
  isToday: boolean;
  now: Date;
  events: CalendarEvent[];
  slotLabelPrefix: string | null;
  onSlot: ((startMinutes: number) => void) | null;
  targetOf: (event: CalendarEvent) => EventTarget;
  viewerRole: Role;
};

function DayColumn({ day, isToday, now, events, slotLabelPrefix, onSlot, targetOf, viewerRole }: DayColumnProps) {
  const t = useTranslations();
  const format = useFormatter();
  const dayLabel = format.dateTime(localDateToDisplayDate(day), { weekday: "long", day: "numeric", month: "short" });
  const positioned = layoutDayEvents(events, day);
  const nowMinutes = toLocalMinutes(now);
  const showNowLine = isToday && nowMinutes >= DAY_START_MINUTES && nowMinutes <= DAY_END_MINUTES;

  return (
    <div className="relative border-l border-border" style={{ height: GRID_HEIGHT_PX }}>
      {slotStartMinutes().map((minutes) => {
        const isPast = localToInstant(day, minutes + TIME_STEP_MINUTES) <= now;
        const timeLabel = minutesToTimeLabel(minutes);
        const slotClass = cn(
          "block w-full border-b border-border/60",
          minutes % 60 === 0 && "border-dashed",
          isPast && "bg-muted/60",
        );

        if (!onSlot || isPast) {
          return <div key={minutes} className={slotClass} style={{ height: SLOT_HEIGHT_PX }} aria-hidden />;
        }

        const label = t("calendar.bookSlot", { date: dayLabel, time: timeLabel });
        return (
          <button
            key={minutes}
            type="button"
            className={cn(
              slotClass,
              "cursor-pointer outline-none hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            )}
            style={{ height: SLOT_HEIGHT_PX }}
            aria-label={slotLabelPrefix ? `${slotLabelPrefix}, ${label}` : label}
            onClick={() => onSlot(minutes)}
          />
        );
      })}

      {positioned.map(({ event, startMinutes, endMinutes, lane, laneCount }) => {
        const start = new Date(event.startAt);
        const end = new Date(event.endAt);
        const isPast = end <= now;
        const heightPx = (endMinutes - startMinutes) * MINUTE_PX;
        const timeText = formatTimeRange(format, start, end);
        const label = event.isMaintenance ? t("calendar.maintenance") : (event.details?.title ?? t("calendar.reserved"));
        const statusText = event.isMaintenance ? t("calendar.maintenance") : t(`status.${event.status}`);
        const target = targetOf(event);
        const ariaLabel = t("calendar.eventLabel", { label, time: timeText, status: statusText });
        const isOwn = event.isMine && !event.isMaintenance;

        return (
          <Popover key={`${event.key}-${day}`}>
            <PopoverTrigger
              render={
                <button
                  type="button"
                  aria-label={[target.popoverLabel, isOwn ? t("calendar.myBooking") : null, ariaLabel].filter(Boolean).join(", ")}
                  className={cn(
                    "absolute z-10 flex flex-col overflow-hidden rounded-lg border-l-4 py-1 text-left text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    // Lajur sempit (beberapa tempahan serentak): padding kecil supaya kod bilik tidak terpotong
                    laneCount > 1 ? "px-1" : "px-2",
                    event.isMaintenance
                      ? MAINTENANCE_BLOCK_CLASS
                      : isOwn
                        ? cn(OWN_BLOCK_CLASS, STATUS_BORDER_CLASSES[event.status])
                        : STATUS_BLOCK_CLASSES[event.status],
                    isPast && "opacity-60",
                  )}
                  style={{
                    top: (startMinutes - DAY_START_MINUTES) * MINUTE_PX + 1,
                    height: heightPx - 2,
                    left: `calc(${(lane / laneCount) * 100}% + 2px)`,
                    width: `calc(${100 / laneCount}% - 4px)`,
                  }}
                />
              }
            >
              {/* shrink-0: baris tidak dimampatkan dalam blok rendah; lebihan dipotong oleh overflow-hidden */}
              {(target.blockLabel || isOwn) && (
                <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold tabular-nums">
                  {isOwn && <UserRound className="size-3 shrink-0" aria-hidden />}
                  <span className="truncate">{target.blockLabel ?? t("calendar.myBooking")}</span>
                </span>
              )}
              <span className="shrink-0 truncate text-[13px] leading-tight font-semibold">{label}</span>
              <span className={cn("shrink-0 truncate text-xs", isOwn ? "text-primary-foreground/85" : "text-muted-foreground")}>{timeText}</span>
              {heightPx >= 80 && !event.isMaintenance && (
                <span className="shrink-0 truncate text-xs">
                  {statusText}
                  {event.quantity !== null && ` · ${t("calendar.units", { count: event.quantity })}`}
                </span>
              )}
              {isAdminRole(viewerRole) && event.details && heightPx >= 100 && (
                <span className="shrink-0 truncate text-xs text-muted-foreground">{event.details.requesterName}</span>
              )}
            </PopoverTrigger>
            <PopoverContent className="w-72">
              <EventPopoverBody
                event={event}
                resource={target.ref}
                resourceLabel={target.popoverLabel}
                viewerRole={viewerRole}
                resourceBookable={target.bookable}
                isPast={isPast}
              />
            </PopoverContent>
          </Popover>
        );
      })}

      {showNowLine && (
        <div
          className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-danger"
          style={{ top: (nowMinutes - DAY_START_MINUTES) * MINUTE_PX }}
          aria-hidden
        >
          <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-danger" />
        </div>
      )}
    </div>
  );
}
