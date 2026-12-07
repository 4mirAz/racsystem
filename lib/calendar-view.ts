import { CALENDAR_END_HOUR, CALENDAR_START_HOUR, TIME_STEP_MINUTES } from "@/lib/constants";
import {
  addDays,
  addMonths,
  daysInRange,
  type LocalDate,
  minutesToTimeLabel,
  monthGridDays,
  startOfMonth,
  startOfWeek,
} from "@/lib/datetime";
import type { ResourceRef } from "@/lib/types";

// Keadaan kalendar disimpan dalam URL: /calendar?view=week&date=2026-12-07&resource=rooms | room:<id> | equipment:<id>

export const CALENDAR_VIEWS = ["day", "week", "month"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];
export const DEFAULT_CALENDAR_VIEW: CalendarView = "week"; // FR6.1

export const DAY_START_MINUTES = CALENDAR_START_HOUR * 60;
export const DAY_END_MINUTES = CALENDAR_END_HOUR * 60;
export const SLOT_COUNT = (DAY_END_MINUTES - DAY_START_MINUTES) / TIME_STEP_MINUTES;

export function isCalendarView(value: string | undefined): value is CalendarView {
  return CALENDAR_VIEWS.some((view) => view === value);
}

export function parseResourceParam(value: string | undefined): ResourceRef | null {
  const match = value?.match(/^(room|equipment):([0-9a-f-]{36})$/i);
  if (!match) return null;
  return { type: match[1] === "room" ? "room" : "equipment", id: match[2] };
}

export function formatResourceParam(ref: ResourceRef): string {
  return `${ref.type}:${ref.id}`;
}

// Skop kalendar: semua bilik sekali (default, FR6.1) atau satu sumber
export type CalendarScope = { type: "rooms" } | ResourceRef;
export const ALL_ROOMS_SCOPE: CalendarScope = { type: "rooms" };
const ALL_ROOMS_PARAM = "rooms";

export function parseCalendarScope(value: string | undefined): CalendarScope | null {
  return value === ALL_ROOMS_PARAM ? ALL_ROOMS_SCOPE : parseResourceParam(value);
}

export function formatCalendarScope(scope: CalendarScope): string {
  return scope.type === "rooms" ? ALL_ROOMS_PARAM : formatResourceParam(scope);
}

export function calendarHref(view: CalendarView, date: LocalDate, scope: CalendarScope): string {
  const params = new URLSearchParams({ view, date, resource: formatCalendarScope(scope) });
  return `/calendar?${params.toString()}`;
}

// Hari yang dipapar dan julat [start, endExclusive) untuk ambil data
export function visibleDays(view: CalendarView, date: LocalDate): LocalDate[] {
  if (view === "day") return [date];
  if (view === "week") return daysInRange(startOfWeek(date), 7);
  return monthGridDays(date);
}

export function shiftDate(view: CalendarView, date: LocalDate, direction: 1 | -1): LocalDate {
  if (view === "day") return addDays(date, direction);
  if (view === "week") return addDays(date, 7 * direction);
  return addMonths(startOfMonth(date), direction);
}

export function slotStartMinutes(): number[] {
  return Array.from({ length: SLOT_COUNT }, (_, index) => DAY_START_MINUTES + index * TIME_STEP_MINUTES);
}

// Pilihan masa borang: 07:00 hingga 21:00, langkah 30 minit
export function timeOptions(): { value: number; label: string }[] {
  return [...slotStartMinutes(), DAY_END_MINUTES].map((minutes) => ({
    value: minutes,
    label: minutesToTimeLabel(minutes),
  }));
}

export function newBookingHref(params: {
  date: LocalDate;
  startMinutes: number;
  endMinutes: number;
  resource?: ResourceRef;
  title?: string; // dari waiting list claim (FR5.4)
  quantity?: number;
}): string {
  const search = new URLSearchParams({
    date: params.date,
    start: minutesToTimeLabel(params.startMinutes),
    end: minutesToTimeLabel(params.endMinutes),
  });
  if (params.title) search.set("title", params.title);
  // FR3.1 (PRD v2.2): bilik ke halaman slot bilik, peralatan ke borang peralatan sahaja
  if (params.resource?.type === "room") {
    return `/bookings/new/room/${params.resource.id}?${search.toString()}`;
  }
  if (params.resource?.type === "equipment") search.set("equipment", params.resource.id);
  if (params.quantity && params.quantity > 1) search.set("qty", String(params.quantity));
  return `/bookings/new/equipment?${search.toString()}`;
}
