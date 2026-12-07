import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BookingStatus } from "@/lib/constants";
import type { ResourceType } from "@/lib/types";

// FR3.4: carian ikut rujukan, tajuk dan resource; tapis ikut tarikh dan jenis resource.
// Borang GET biasa: berfungsi tanpa JavaScript dan hasil boleh dikongsi melalui URL.
export async function BookingsFilterForm({
  status,
  query,
  from,
  to,
  resourceType,
}: {
  status: BookingStatus | null;
  query: string;
  from: string;
  to: string;
  resourceType: ResourceType | null;
}) {
  const t = await getTranslations();
  const selectClass =
    "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

  return (
    <form method="get" action="/bookings" className="grid gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto] md:items-end">
      {status && <input type="hidden" name="status" value={status} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor="filter-q" className="text-[13px]">
          {t("myBookings.searchLabel")}
        </Label>
        <Input id="filter-q" name="q" type="search" defaultValue={query} placeholder={t("myBookings.searchPlaceholder")} className="h-10" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="filter-from" className="text-[13px]">
          {t("myBookings.from")}
        </Label>
        <Input id="filter-from" name="from" type="date" defaultValue={from} className="h-10" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="filter-to" className="text-[13px]">
          {t("myBookings.to")}
        </Label>
        <Input id="filter-to" name="to" type="date" defaultValue={to} className="h-10" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="filter-type" className="text-[13px]">
          {t("myBookings.resourceType")}
        </Label>
        {/* Select natif supaya nilai dihantar oleh borang GET tanpa JavaScript */}
        <select id="filter-type" name="type" defaultValue={resourceType ?? ""} className={selectClass}>
          <option value="">{t("common.all")}</option>
          <option value="room">{t("myBookings.typeRoom")}</option>
          <option value="equipment">{t("myBookings.typeEquipment")}</option>
        </select>
      </div>
      <div className="flex gap-2">
        <Button type="submit">{t("common.apply")}</Button>
        <Link href={status ? `/bookings?status=${status}` : "/bookings"} className={buttonVariants({ variant: "outline" })}>
          {t("common.reset")}
        </Link>
      </div>
    </form>
  );
}
