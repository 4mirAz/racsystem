// Malaysia tiada DST, jadi offset tetap +08:00. Database simpan UTC.
// LocalDate = tarikh kalendar Malaysia, YYYY-MM-DD.

export const APP_TIME_ZONE = "Asia/Kuala_Lumpur";
const OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type LocalDate = string;

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isLocalDate(value: string | undefined | null): value is LocalDate {
  if (!value || !LOCAL_DATE_PATTERN.test(value)) return false;
  return toLocalDate(localDateToUtcMidnight(value)) === value;
}

// Tarikh Malaysia bagi satu instant
export function toLocalDate(instant: Date): LocalDate {
  return new Date(instant.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

// Minit sejak tengah malam (waktu Malaysia) bagi satu instant
export function toLocalMinutes(instant: Date): number {
  const shifted = new Date(instant.getTime() + OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

// Tarikh + minit waktu Malaysia ke instant UTC
export function localToInstant(date: LocalDate, minutes: number): Date {
  return new Date(localDateToUtcMidnight(date).getTime() + minutes * 60_000 - OFFSET_MS);
}

// Untuk format tarikh sahaja: tengah hari UTC supaya tarikh tidak berubah dalam mana-mana zon
export function localDateToDisplayDate(date: LocalDate): Date {
  return new Date(localDateToUtcMidnight(date).getTime() + DAY_MS / 2);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(localDateToUtcMidnight(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

export function addMonths(date: LocalDate, months: number): LocalDate {
  const base = localDateToUtcMidnight(date);
  const target = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + months, 1));
  return target.toISOString().slice(0, 10);
}

// Minggu bermula Isnin
export function startOfWeek(date: LocalDate): LocalDate {
  const weekday = localDateToUtcMidnight(date).getUTCDay(); // 0 = Ahad
  return addDays(date, -((weekday + 6) % 7));
}

export function startOfMonth(date: LocalDate): LocalDate {
  return `${date.slice(0, 7)}-01`;
}

export function daysInRange(start: LocalDate, count: number): LocalDate[] {
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

// Grid bulan penuh: minggu lengkap Isnin hingga Ahad yang meliputi bulan itu
export function monthGridDays(date: LocalDate): LocalDate[] {
  const first = startOfMonth(date);
  const gridStart = startOfWeek(first);
  const nextMonthFirst = addMonths(first, 1);
  const lastOfMonth = addDays(nextMonthFirst, -1);
  const gridEnd = addDays(startOfWeek(lastOfMonth), 6);
  const count = Math.round(
    (localDateToUtcMidnight(gridEnd).getTime() - localDateToUtcMidnight(gridStart).getTime()) / DAY_MS,
  ) + 1;
  return daysInRange(gridStart, count);
}

export function minutesToTimeLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function localDateToUtcMidnight(date: LocalDate): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}
