"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { type CalendarScope, calendarHref } from "@/lib/calendar-view";
import { addDays, type LocalDate, localDateToDisplayDate, localToInstant } from "@/lib/datetime";
import { MAINTENANCE_DOT_CLASS, STATUS_DOT_CLASSES } from "@/lib/status-styles";
import type { CalendarEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

import { formatTime } from "./format";
import type { CalendarResourceOption } from "./types";

const MAX_EVENTS_PER_DAY = 3;

type MonthGridProps = {
  days: LocalDate[];
  monthKey: string; // YYYY-MM bulan yang dipapar
  today: LocalDate;
  events: CalendarEvent[];
  scope: CalendarScope;
  rooms: CalendarResourceOption[];
};

// Paparan Month: ringkasan setiap hari. Klik hari buka paparan Day untuk tempah atau lihat butiran.
export function MonthGrid({ days, monthKey, today, events, scope, rooms }: MonthGridProps) {
  const t = useTranslations("calendar");
  const format = useFormatter();
  const weekdayHeaders = days.slice(0, 7);
  // Semua bilik: setiap baris tanda kod bilik supaya jelas bilik mana yang ditempah
  const roomCodes = new Map(scope.type === "rooms" ? rooms.map((room) => [room.ref.id, room.shortLabel]) : []);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="grid grid-cols-7 border-b border-border" aria-hidden>
        {weekdayHeaders.map((day) => (
          <div key={day} className="py-2 text-center text-xs font-medium text-muted-foreground">
            {format.dateTime(localDateToDisplayDate(day), { weekday: "short" })}
          </div>
        ))}
      </div>
      <ul className="grid grid-cols-7">
        {days.map((day) => {
          const dayEvents = eventsOnDay(events, day);
          const isOtherMonth = !day.startsWith(monthKey);
          const isToday = day === today;
          const display = localDateToDisplayDate(day);
          const isPastDay = day < today;

          return (
            <li key={day} className="min-h-24 border-r border-b border-border p-1 [&:nth-child(7n)]:border-r-0 md:min-h-28 md:p-1.5">
              <Link
                href={calendarHref("day", day, scope)}
                aria-label={t("dayView", { date: format.dateTime(display, { dateStyle: "full" }) })}
                className={cn(
                  "flex h-full flex-col gap-1 rounded-md p-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                  (isOtherMonth || isPastDay) && "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 items-center justify-center rounded-full text-xs font-semibold",
                    isToday && "bg-primary text-primary-foreground",
                  )}
                >
                  {format.dateTime(display, { day: "numeric" })}
                </span>
                {dayEvents.slice(0, MAX_EVENTS_PER_DAY).map((event) => (
                  <span
                    key={event.key}
                    className={cn(
                      "flex min-w-0 items-center gap-1 text-xs",
                      // Tempahan sendiri: pil primary pejal, titik status dengan cincin putih (DESIGN_SYSTEM Seksyen 7)
                      event.isMine && !event.isMaintenance && "-mx-1 rounded-md bg-primary px-1 py-0.5 text-primary-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        event.isMaintenance ? MAINTENANCE_DOT_CLASS : STATUS_DOT_CLASSES[event.status],
                        event.isMine && !event.isMaintenance && "ring-1 ring-primary-foreground",
                      )}
                      aria-hidden
                    />
                    <span className="hidden shrink-0 tabular-nums md:inline">
                      {formatTime(format, new Date(event.startAt))}
                    </span>
                    {roomCodes.has(event.resourceId) && (
                      <span className="shrink-0 font-semibold tabular-nums">{roomCodes.get(event.resourceId)}</span>
                    )}
                    <span className={cn("truncate", event.isMine && "font-semibold")}>
                      {event.isMaintenance ? t("maintenance") : (event.details?.title ?? t("reserved"))}
                    </span>
                  </span>
                ))}
                {dayEvents.length > MAX_EVENTS_PER_DAY && (
                  <span className="text-xs text-muted-foreground">
                    {t("moreEvents", { count: dayEvents.length - MAX_EVENTS_PER_DAY })}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function eventsOnDay(events: CalendarEvent[], day: LocalDate): CalendarEvent[] {
  const dayStart = localToInstant(day, 0);
  const dayEnd = localToInstant(addDays(day, 1), 0);
  return events.filter((event) => new Date(event.startAt) < dayEnd && new Date(event.endAt) > dayStart);
}
