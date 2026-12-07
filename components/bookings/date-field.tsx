"use client";

import { CalendarDays } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { enUS, ms } from "react-day-picker/locale";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MAX_BOOKING_DATES } from "@/lib/constants";
import { type LocalDate, localDateToDisplayDate } from "@/lib/datetime";

type DateFieldProps = {
  id: string;
  values: LocalDate[];
  isMultiple: boolean;
  minDate: LocalDate;
  invalid: boolean;
  describedBy?: string;
  onChange: (values: LocalDate[]) => void;
};

// Date picker shadcn. Tarikh lepas dilumpuhkan (BR2), server tetap semak semula.
// Mod beberapa hari (FR3.8): popover kekal terbuka, had MAX_BOOKING_DATES, sekurang-kurangnya satu tarikh.
export function DateField({ id, values, isMultiple, minDate, invalid, describedBy, onChange }: DateFieldProps) {
  const t = useTranslations("booking");
  const format = useFormatter();
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const pickerLocale = locale === "en" ? enUS : ms;
  const firstDate = values[0];

  const label =
    values.length > 1
      ? t("datesSelected", { count: values.length })
      : firstDate
        ? format.dateTime(localDateToDisplayDate(firstDate), { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        : t("pickDate");

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            variant="outline"
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            className="w-full justify-start font-normal sm:w-64"
          />
        }
      >
        <CalendarDays aria-hidden className="text-muted-foreground" />
        {label}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        {isMultiple ? (
          <div className="flex flex-col">
            <Calendar
              mode="multiple"
              max={MAX_BOOKING_DATES}
              locale={pickerLocale}
              selected={values.map(toPickerDate)}
              defaultMonth={firstDate ? toPickerDate(firstDate) : undefined}
              disabled={{ before: toPickerDate(minDate) }}
              onSelect={(selected) => {
                if (!selected || selected.length === 0) return;
                onChange(selected.map(fromPickerDate).sort());
              }}
            />
            <div className="flex items-center justify-between gap-2 border-t border-border p-3">
              <span className="text-xs text-muted-foreground">{t("multiDayLimit", { max: MAX_BOOKING_DATES })}</span>
              <Button type="button" onClick={() => setIsOpen(false)}>
                {t("addOnsDone")}
              </Button>
            </div>
          </div>
        ) : (
          <Calendar
            mode="single"
            locale={pickerLocale}
            selected={firstDate ? toPickerDate(firstDate) : undefined}
            defaultMonth={firstDate ? toPickerDate(firstDate) : undefined}
            disabled={{ before: toPickerDate(minDate) }}
            onSelect={(selected) => {
              if (!selected) return;
              onChange([fromPickerDate(selected)]);
              setIsOpen(false);
            }}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

// DayPicker guna Date tempatan pelayar. Tukar hanya bahagian tarikh, tanpa masa.
function toPickerDate(value: LocalDate): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function fromPickerDate(date: Date): LocalDate {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
