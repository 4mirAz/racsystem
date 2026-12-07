"use client";

import { useFormatter, useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/skeleton";
import type { RefreshmentProvider } from "@/lib/constants";
import {
  type LocalDate,
  localDateToDisplayDate,
  minutesToTimeLabel,
} from "@/lib/datetime";

import { durationValues } from "./format-duration";
import type { EquipmentOption, RoomOption } from "./form-types";

type BookingSummaryProps = {
  dates: LocalDate[];
  startMinutes: number;
  endMinutes: number;
  room: RoomOption | null;
  refreshment?: RefreshmentProvider | null;
  equipmentLines: { item: EquipmentOption; quantity: number }[];
  isChecking: boolean;
};

// DESIGN_SYSTEM Section 8.7: bilik + equipment + tempoh
export function BookingSummary({
  dates,
  startMinutes,
  endMinutes,
  room,
  refreshment = null,
  equipmentLines,
  isChecking,
}: BookingSummaryProps) {
  const t = useTranslations();
  const format = useFormatter();
  const hasResources = room !== null || equipmentLines.length > 0;

  return (
    <dl className="flex flex-col gap-3 text-sm">
      <div>
        <dt className="text-xs text-muted-foreground">
          {dates.length > 1
            ? t("booking.datesCount", { count: dates.length })
            : t("booking.date")}
        </dt>
        <dd className="font-medium">
          <ul className="flex flex-col gap-0.5">
            {dates.map((date) => (
              <li key={date}>
                {format.dateTime(localDateToDisplayDate(date), {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </li>
            ))}
          </ul>
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">{t("calendar.time")}</dt>
        <dd className="font-medium">
          {minutesToTimeLabel(startMinutes)} – {minutesToTimeLabel(endMinutes)}
          {endMinutes > startMinutes && (
            <span className="block text-xs font-normal text-muted-foreground">
              {t(
                "booking.durationValue",
                durationValues(endMinutes - startMinutes),
              )}
            </span>
          )}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">
          {t("calendar.resource")}
        </dt>
        <dd>
          {hasResources ? (
            <ul className="flex flex-col gap-1">
              {room && (
                <li className="font-medium">
                  {room.code} · {room.name}
                </li>
              )}
              {equipmentLines.map(({ item, quantity }) => (
                <li key={item.id} className="flex justify-between gap-2">
                  <span>{item.name}</span>
                  <span className="tabular-nums">
                    {t("calendar.units", { count: quantity })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">
              {t("booking.summaryEmpty")}
            </span>
          )}
        </dd>
      </div>
      {refreshment && (
        <div>
          <dt className="text-xs text-muted-foreground">
            {t("bookingDetail.refreshment")}
          </dt>
          <dd className="font-medium">
            {t(`refreshmentProviders.${refreshment}`)}
          </dd>
        </div>
      )}
      {isChecking && hasResources && (
        <div className="flex items-center gap-2" role="status">
          <Skeleton className="h-3 w-3 rounded-full" />
          <span className="text-xs text-muted-foreground">
            {t("booking.checking")}
          </span>
        </div>
      )}
    </dl>
  );
}
