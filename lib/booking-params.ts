import { DAY_END_MINUTES, DAY_START_MINUTES } from "@/lib/calendar-view";
import { TIME_STEP_MINUTES } from "@/lib/constants";
import { addDays, type LocalDate } from "@/lib/datetime";

export const DEFAULT_DURATION_MINUTES = 60;

export function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// HH:MM pada langkah 30 minit dalam waktu 08:00 hingga 17:00, selain itu null
export function parseTime(value: string | undefined): number | null {
  const match = value?.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  const isOnStep = minutes % TIME_STEP_MINUTES === 0;
  return isOnStep && minutes >= DAY_START_MINUTES && minutes <= DAY_END_MINUTES ? minutes : null;
}

export function parseQuantity(value: string | undefined, max: number): number {
  const quantity = Number.parseInt(value ?? "", 10);
  return Number.isInteger(quantity) && quantity >= 1 ? Math.min(quantity, max) : 1;
}

// Slot 30 minit seterusnya hari ini; jika sudah lewat, esok pada awal waktu tempahan
export function nextAvailableSlot(today: LocalDate, nowMinutes: number): { date: LocalDate; startMinutes: number } {
  const nextSlot = Math.ceil((nowMinutes + 1) / TIME_STEP_MINUTES) * TIME_STEP_MINUTES;
  const startMinutes = Math.max(nextSlot, DAY_START_MINUTES);
  if (startMinutes + TIME_STEP_MINUTES <= DAY_END_MINUTES) {
    return { date: today, startMinutes };
  }
  return { date: addDays(today, 1), startMinutes: DAY_START_MINUTES };
}
