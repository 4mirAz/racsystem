"use client";

import { useFormatter, useTranslations } from "next-intl";

import { DAY_END_MINUTES, DAY_START_MINUTES } from "@/lib/calendar-view";
import { TIME_STEP_MINUTES } from "@/lib/constants";
import { type LocalDate, localDateToDisplayDate, localToInstant, minutesToTimeLabel } from "@/lib/datetime";
import { cn } from "@/lib/utils";

export type BusyInterval = { startAt: string; endAt: string; isMine: boolean };
// partial (PRD v2.27): sibuk pada sebahagian tarikh dipilih sahaja; boleh dipilih, tarikh bertindih dilangkau semasa hantar
export type SlotState = "free" | "partial" | "busy" | "mine" | "past";
export type BusyHit = { date: LocalDate; interval: BusyInterval };
export type Slot = { startMinutes: number; state: SlotState; busy: BusyHit[] };

// Status setiap slot 30 minit merentas tarikh dipilih (FR3.8): kosong hanya jika kosong pada semua tarikh.
// Sibuk pada sebahagian tarikh sahaja = partial (PRD v2.27, FR3.8).
// Overlap [mula, tamat) seperti BR4.
export function buildSlots(dates: LocalDate[], busy: BusyInterval[], now: Date): Slot[] {
  const slots: Slot[] = [];
  for (let start = DAY_START_MINUTES; start < DAY_END_MINUTES; start += TIME_STEP_MINUTES) {
    const hits: BusyHit[] = [];
    let isPast = false;
    for (const date of dates) {
      const slotStart = localToInstant(date, start);
      const slotEnd = localToInstant(date, start + TIME_STEP_MINUTES);
      if (slotStart < now) isPast = true;
      const interval = busy.find((entry) => new Date(entry.startAt) < slotEnd && new Date(entry.endAt) > slotStart);
      if (interval) hits.push({ date, interval });
    }
    const state: SlotState = isPast
      ? "past"
      : hits.length === 0
        ? "free"
        : hits.length < dates.length
          ? "partial"
          : hits.every((hit) => hit.interval.isMine)
          ? "mine"
          : "busy";
    slots.push({ startMinutes: start, state, busy: hits });
  }
  return slots;
}

type DateStripProps = {
  dates: LocalDate[];
  today: LocalDate;
  selected: LocalDate[];
  isMultiple: boolean;
  onPick: (date: LocalDate) => void;
};

// Satu baris tarikh yang boleh diskrol mendatar. Mod beberapa hari: klik togol tarikh (FR3.8).
export function DateStrip({ dates, today, selected, isMultiple, onPick }: DateStripProps) {
  const t = useTranslations("booking");
  const format = useFormatter();

  return (
    <div
      role={isMultiple ? "group" : "radiogroup"}
      aria-label={t("pickDate")}
      className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
    >
      {dates.map((date) => {
        const display = localDateToDisplayDate(date);
        const isSelected = selected.includes(date);
        return (
          <button
            key={date}
            type="button"
            role={isMultiple ? "checkbox" : "radio"}
            aria-checked={isSelected}
            onClick={() => onPick(date)}
            className={cn(
              "flex w-16 shrink-0 flex-col items-center rounded-lg border px-2 py-2 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface hover:border-primary hover:bg-primary-soft",
            )}
          >
            <span className={cn("text-xs", !isSelected && "text-muted-foreground")}>
              {date === today ? t("today") : format.dateTime(display, { weekday: "short" })}
            </span>
            <span className="text-lg leading-tight font-semibold tabular-nums">{format.dateTime(display, { day: "numeric" })}</span>
            <span className={cn("text-xs", !isSelected && "text-muted-foreground")}>
              {format.dateTime(display, { month: "short" })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

type SlotGridProps = {
  slots: Slot[];
  selection: { startMinutes: number; endMinutes: number } | null;
  onSelect: (slot: Slot) => void;
};

// Slot kosong boleh dipilih; slot penuh masih boleh diklik untuk pilihan Join Waiting List (FR3.1)
export function SlotGrid({ slots, selection, onSelect }: SlotGridProps) {
  const t = useTranslations("booking");

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {slots.map((slot) => {
          const isSelected =
            selection !== null && slot.startMinutes >= selection.startMinutes && slot.startMinutes < selection.endMinutes;
          // Tunjuk julat penuh supaya slot terakhir jelas tamat 17:00 (FR6.1, PRD v2.22)
          const label = `${minutesToTimeLabel(slot.startMinutes)}–${minutesToTimeLabel(slot.startMinutes + TIME_STEP_MINUTES)}`;
          const stateLabel = isSelected ? t("slotSelected") : t(`slotState.${slot.state}`);
          return (
            <li key={slot.startMinutes}>
              <button
                type="button"
                disabled={slot.state === "past" || slot.state === "mine"}
                aria-pressed={isSelected}
                aria-label={`${label}, ${stateLabel}`}
                onClick={() => onSelect(slot)}
                className={cn(
                  "flex h-12 w-full flex-col items-center justify-center rounded-lg border text-sm tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  isSelected && "border-primary bg-primary font-semibold text-primary-foreground",
                  !isSelected && slot.state === "free" && "border-border bg-surface hover:border-primary hover:bg-primary-soft",
                  !isSelected && slot.state === "busy" && "border-info/40 bg-info/10 text-foreground",
                  !isSelected && slot.state === "partial" && "border-dashed border-info/60 bg-surface hover:border-primary hover:bg-primary-soft",
                  !isSelected && slot.state === "mine" && "border-primary/40 bg-primary-soft text-foreground",
                  slot.state === "past" && "border-transparent bg-muted text-muted-foreground opacity-60",
                )}
              >
                <span>{label}</span>
                {(slot.state === "busy" || slot.state === "mine" || slot.state === "partial") && !isSelected && (
                  <span className="text-[11px] leading-none text-muted-foreground">{t(`slotState.${slot.state}`)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={t("slotLegend")}>
        <LegendItem className="border-border bg-surface" label={t("slotState.free")} />
        <LegendItem className="border-primary bg-primary" label={t("slotSelected")} />
        <LegendItem className="border-info/40 bg-info/10" label={t("slotState.busy")} />
        {slots.some((slot) => slot.state === "partial") && (
          <LegendItem className="border-dashed border-info/60 bg-surface" label={t("slotState.partial")} />
        )}
        <LegendItem className="border-primary/40 bg-primary-soft" label={t("slotState.mine")} />
        <LegendItem className="border-transparent bg-muted" label={t("slotState.past")} />
      </ul>
    </div>
  );
}

function LegendItem({ className, label }: { className: string; label: string }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cn("size-3 rounded-sm border", className)} aria-hidden />
      {label}
    </li>
  );
}

// Pilihan slot: klik pertama tetapkan mula, klik slot kemudian lanjutkan hingga slot itu jika semua di antara kosong
// (atau partial: kosong pada sekurang-kurangnya satu tarikh)
export function nextSelection(
  slots: Slot[],
  current: { startMinutes: number; endMinutes: number } | null,
  clicked: Slot,
  maxMinutes: number,
): { startMinutes: number; endMinutes: number } | null {
  const single = { startMinutes: clicked.startMinutes, endMinutes: clicked.startMinutes + TIME_STEP_MINUTES };
  if (!current) return single;
  const isSingleSame =
    current.startMinutes === clicked.startMinutes && current.endMinutes === clicked.startMinutes + TIME_STEP_MINUTES;
  if (isSingleSame) return null;
  if (clicked.startMinutes < current.startMinutes) return single;

  const endMinutes = clicked.startMinutes + TIME_STEP_MINUTES;
  const span = slots.filter((slot) => slot.startMinutes >= current.startMinutes && slot.startMinutes < endMinutes);
  const allFree = span.every((slot) => slot.state === "free" || slot.state === "partial");
  return allFree && endMinutes - current.startMinutes <= maxMinutes ? { startMinutes: current.startMinutes, endMinutes } : single;
}
