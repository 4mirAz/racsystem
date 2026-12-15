"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CALENDAR_VIEWS,
  type CalendarView,
  ALL_ROOMS_SCOPE,
  type CalendarScope,
  calendarHref,
  formatCalendarScope,
  formatResourceParam,
  parseCalendarScope,
  shiftDate,
  visibleDays,
} from "@/lib/calendar-view";
import { type LocalDate, localDateToDisplayDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

import type { CalendarResourceOption } from "./types";

type CalendarToolbarProps = {
  view: CalendarView;
  date: LocalDate;
  today: LocalDate;
  scope: CalendarScope;
  resources: CalendarResourceOption[];
};

// DESIGN_SYSTEM Section 7: Previous, Today, Next, tajuk, pemilih Day / Week / Month, pemilih resource.
export function CalendarToolbar({ view, date, today, scope, resources }: CalendarToolbarProps) {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
  // Penanda Day / Week / Month bergerak serta-merta bila diklik (Motion layoutId)
  const [clickedView, setClickedView] = useState<CalendarView | null>(null);
  const activeView = clickedView ?? view;

  const rooms = resources.filter((option) => option.ref.type === "room");
  const equipments = resources.filter((option) => option.ref.type === "equipment");
  const selectItems = {
    [formatCalendarScope(ALL_ROOMS_SCOPE)]: t("calendar.allRooms"),
    ...Object.fromEntries(resources.map((option) => [formatResourceParam(option.ref), option.label])),
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Link
            href={calendarHref(view, shiftDate(view, date, -1), scope)}
            aria-label={t("calendar.previous")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ChevronLeft aria-hidden />
          </Link>
          <Link
            href={calendarHref(view, today, scope)}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("calendar.today")}
          </Link>
          <Link
            href={calendarHref(view, shiftDate(view, date, 1), scope)}
            aria-label={t("calendar.next")}
            className={buttonVariants({ variant: "outline", size: "icon" })}
          >
            <ChevronRight aria-hidden />
          </Link>
        </div>
        <h2 className="text-base font-semibold md:text-lg" aria-live="polite">
          {formatTitle(format, view, date)}
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t("calendar.views.label")}
          className="flex items-center rounded-lg border border-border p-0.5"
        >
          {CALENDAR_VIEWS.map((option) => (
            <Link
              key={option}
              href={calendarHref(option, date, scope)}
              aria-current={option === view ? "page" : undefined}
              onClick={() => setClickedView(option)}
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "relative hover:bg-transparent",
                option === activeView ? "font-semibold" : "text-muted-foreground",
              )}
            >
              {option === activeView && (
                <motion.span
                  layoutId="calendar-view-indicator"
                  aria-hidden
                  className="absolute inset-0 rounded-md bg-secondary"
                  transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
                />
              )}
              <span className="relative">{t(`calendar.views.${option}`)}</span>
            </Link>
          ))}
        </div>

        <Select
          items={selectItems}
          value={formatCalendarScope(scope)}
          onValueChange={(value) => {
            const next = typeof value === "string" ? parseCalendarScope(value) : null;
            if (next) router.push(calendarHref(view, date, next));
          }}
        >
          <SelectTrigger aria-label={t("calendar.resource")} className="h-10 min-w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={formatCalendarScope(ALL_ROOMS_SCOPE)}>{t("calendar.allRooms")}</SelectItem>
            <SelectGroup>
              <SelectLabel>{t("calendar.rooms")}</SelectLabel>
              {rooms.map((option) => (
                <ResourceSelectItem key={option.ref.id} option={option} />
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>{t("calendar.equipment")}</SelectLabel>
              {equipments.map((option) => (
                <ResourceSelectItem key={option.ref.id} option={option} />
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function ResourceSelectItem({ option }: { option: CalendarResourceOption }) {
  const t = useTranslations("resourceStatus");
  // Resource bukan active masih boleh dilihat dalam kalendar, tetapi dilabel (FR6.5)
  return (
    <SelectItem value={formatResourceParam(option.ref)}>
      {option.label}
      {option.status !== "active" && (
        <span className="text-xs text-muted-foreground">({t(option.status)})</span>
      )}
    </SelectItem>
  );
}

function formatTitle(format: ReturnType<typeof useFormatter>, view: CalendarView, date: LocalDate): string {
  const display = localDateToDisplayDate(date);
  if (view === "day") {
    return format.dateTime(display, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  if (view === "month") {
    return format.dateTime(display, { month: "long", year: "numeric" });
  }
  const days = visibleDays("week", date);
  const range = format.dateTimeRange(localDateToDisplayDate(days[0]), localDateToDisplayDate(days[6]), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  // ICU Node dan pelayar beza jenis ruang di sekitar "–" (U+2009 vs biasa); seragamkan elak hydration mismatch
  return range.replace(/[\u2009\u202F\u00A0]/g, " ");
}
