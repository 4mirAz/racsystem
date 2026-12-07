import type { useFormatter } from "next-intl";

type Formatter = ReturnType<typeof useFormatter>;

const TIME_FORMAT = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;

export function formatTime(format: Formatter, instant: Date): string {
  return format.dateTime(instant, TIME_FORMAT);
}

export function formatTimeRange(format: Formatter, start: Date, end: Date): string {
  return `${formatTime(format, start)} – ${formatTime(format, end)}`;
}
