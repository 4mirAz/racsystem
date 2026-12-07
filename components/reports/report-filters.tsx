"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  REPORT_RANGES,
  type ReportPeriod,
  type ReportRange,
} from "@/lib/report-period";

const ALL_RESOURCES = "all";

type Option = { value: string; label: string };

type ReportFiltersProps = {
  period: ReportPeriod;
  currentMonth: string;
  anchorOptions: Record<ReportRange, Option[]>;
  resource: string | null;
  rooms: Option[];
  equipments: Option[];
};

// FR10.1: tapis tempoh (bulan / 6 bulan / tahun) dan resource. Tukar pilihan terus kemas kini URL.
export function ReportFilters({
  period,
  currentMonth,
  anchorOptions,
  resource,
  rooms,
  equipments,
}: ReportFiltersProps) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const anchors = anchorOptions[period.range];
  const resourceItems = {
    [ALL_RESOURCES]: t("reports.allResources"),
    ...Object.fromEntries(
      [...rooms, ...equipments].map((option) => [option.value, option.label]),
    ),
  };

  function navigate(next: ReportPeriod, nextResource: string | null) {
    const search = new URLSearchParams({ range: next.range, at: next.anchor });
    if (nextResource) search.set("resource", nextResource);
    router.push(`${pathname}?${search.toString()}`);
  }

  // Tukar jenis tempoh: kekalkan tahun yang sedang dilihat jika boleh
  function changeRange(range: ReportRange) {
    if (range === period.range) return;
    const year = period.anchor.slice(0, 4);
    const anchor =
      range === "year"
        ? year
        : period.range === "year"
          ? year === currentMonth.slice(0, 4)
            ? currentMonth
            : `${year}-12`
          : period.anchor;
    navigate({ range, anchor }, resource);
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div
        role="group"
        aria-label={t("reports.range")}
        className="flex items-center rounded-lg border border-border p-0.5"
      >
        {REPORT_RANGES.map((range) => (
          <Button
            key={range}
            type="button"
            size="sm"
            variant={range === period.range ? "secondary" : "ghost"}
            aria-pressed={range === period.range}
            className={
              range === period.range
                ? "flex-1 font-semibold"
                : "flex-1 text-muted-foreground"
            }
            onClick={() => changeRange(range)}
          >
            {t(`reports.ranges.${range}`)}
          </Button>
        ))}
      </div>

      <Select
        items={Object.fromEntries(
          anchors.map((option) => [option.value, option.label]),
        )}
        value={period.anchor}
        onValueChange={(value) => {
          if (typeof value === "string")
            navigate({ range: period.range, anchor: value }, resource);
        }}
      >
        <SelectTrigger
          aria-label={t(`reports.anchorLabel.${period.range}`)}
          className="h-10 w-full sm:w-48"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {anchors.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        items={resourceItems}
        value={resource ?? ALL_RESOURCES}
        onValueChange={(value) => {
          if (typeof value === "string")
            navigate(period, value === ALL_RESOURCES ? null : value);
        }}
      >
        <SelectTrigger
          aria-label={t("reports.colResource")}
          className="h-10 w-full sm:w-56"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_RESOURCES}>
            {t("reports.allResources")}
          </SelectItem>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>{t("calendar.rooms")}</SelectLabel>
            {rooms.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
          <SelectGroup>
            <SelectLabel>{t("calendar.equipment")}</SelectLabel>
            {equipments.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
