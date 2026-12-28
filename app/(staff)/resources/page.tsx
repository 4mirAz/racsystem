import { CalendarDays, Check, MapPin, Search, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { LinkTabs } from "@/components/layout/link-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { PaxFilter } from "@/components/resources/pax-filter";
import {
  AvailabilityIndicator,
  type AvailabilityTone,
} from "@/components/resources/availability-indicator";
import { ResourceImage } from "@/components/resources/resource-image";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { calendarHref, DEFAULT_CALENDAR_VIEW } from "@/lib/calendar-view";
import { isAdminRole, ROOM_PAX_OPTIONS } from "@/lib/constants";
import { listCatalog } from "@/lib/data/resources";
import { toLocalDate } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { ResourceType } from "@/lib/types";

type CatalogCard = {
  type: ResourceType;
  id: string;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
  statusKey: "active" | "maintenance" | "damaged" | "inactive";
  meta: { icon: typeof Users; text: string }[];
  details: string | null;
  facilities: string[];
  capacity: number | null;
  note: string | null;
  indicator: { text: string; tone: AvailabilityTone };
  bookHref: string;
};

// FR4.5: katalog kad untuk Staff. Resource inactive disembunyikan.
// Admin guna Urus Sumber yang sudah ada status semasa (PRD v2.6).
export default async function ResourcesPage({
  searchParams,
}: PageProps<"/resources">) {
  const user = await requireUser();
  if (isAdminRole(user.role)) redirect("/admin/resources");
  const t = await getTranslations();
  const params = await searchParams;
  const typeParam = Array.isArray(params.type) ? params.type[0] : params.type;
  const type: ResourceType | null =
    typeParam === "room" || typeParam === "equipment" ? typeParam : null;
  const queryParam = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = (queryParam ?? "").trim();
  const paxParam = Number(
    Array.isArray(params.pax) ? params.pax[0] : params.pax,
  );
  const pax = ROOM_PAX_OPTIONS.find((option) => option === paxParam) ?? null;

  const now = new Date();
  const today = toLocalDate(now);
  const { rooms, equipments } = await listCatalog(now);
  // Pilihan kemudahan diambil dari data bilik (diisi Admin), bukan senarai tetap
  const facilityOptions = [
    ...new Set(rooms.flatMap((room) => room.facilities)),
  ].sort((a, b) => a.localeCompare(b));
  const facilityParam = params.facility ?? [];
  const facilities = (
    Array.isArray(facilityParam) ? facilityParam : [facilityParam]
  ).filter((value) => facilityOptions.includes(value));
  const isRoomFilterActive = pax !== null || facilities.length > 0;

  const cards: CatalogCard[] = [
    ...rooms.map((room) => ({
      type: "room" as const,
      id: room.id,
      name: `${room.code} · ${room.name}`,
      imageUrl: room.image_url,
      isActive: room.status === "active",
      statusKey: room.status,
      meta: [
        { icon: Users, text: t("calendar.capacity", { count: room.capacity }) },
        { icon: MapPin, text: room.location ?? "" },
      ],
      details: room.facilities.join(", ") || null,
      facilities: room.facilities,
      capacity: room.capacity,
      note: null,
      indicator: room.isBusyNow
        ? { text: t("resourcesPage.busyNow"), tone: "busy" as const }
        : { text: t("resourcesPage.freeNow"), tone: "free" as const },
      bookHref: `/bookings/new/room/${room.id}`, // FR4.5: buka halaman slot bilik
    })),
    ...equipments.map((item) => ({
      type: "equipment" as const,
      id: item.id,
      name: item.name,
      imageUrl: item.image_url,
      isActive: item.status === "active",
      statusKey: item.status,
      meta: [],
      details: item.specs,
      facilities: [] as string[],
      capacity: null,
      note:
        item.overdueUnits > 0
          ? t("resourcesPage.overdueUnits", { count: item.overdueUnits })
          : null,
      indicator: {
        text: t("resourcesPage.unitsNow", {
          available: item.availableNow,
          total: item.total_units,
        }),
        tone: item.availableNow > 0 ? ("free" as const) : ("busy" as const),
      },
      bookHref: `/bookings/new/equipment?equipment=${item.id}`,
    })),
  ]
    .filter((card) => !type || card.type === type)
    .filter(
      (card) => !query || card.name.toLowerCase().includes(query.toLowerCase()),
    )
    // Tapis pax hanya untuk bilik; bilik terkecil yang muat dipapar dahulu
    .filter(
      (card) =>
        pax === null || (card.capacity !== null && card.capacity >= pax),
    )
    // Bilik mesti ada semua kemudahan yang dipilih
    .filter((card) =>
      facilities.every((facility) => card.facilities.includes(facility)),
    )
    .sort((a, b) => (pax === null ? 0 : (a.capacity ?? 0) - (b.capacity ?? 0)));

  // Tapis pax dan kemudahan untuk bilik sahaja, jadi dibawa hanya ke tab Bilik
  const resourcesHref = (next: {
    type: ResourceType | null;
    facilities: string[];
  }) => {
    const search = new URLSearchParams();
    if (next.type) search.set("type", next.type);
    if (query) search.set("q", query);
    if (next.type === "room") {
      if (pax !== null) search.set("pax", String(pax));
      next.facilities.forEach((facility) =>
        search.append("facility", facility),
      );
    }
    return search.toString() ? `/resources?${search.toString()}` : "/resources";
  };
  const tabHref = (tabType: ResourceType | null) =>
    resourcesHref({ type: tabType, facilities });
  const facilityHref = (facility: string) =>
    resourcesHref({
      type: "room",
      facilities: facilities.includes(facility)
        ? facilities.filter((entry) => entry !== facility)
        : [...facilities, facility],
    });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("nav.resources")}
        description={t("resourcesPage.description")}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <LinkTabs
          label={t("resourcesPage.typeFilter")}
          tabs={[
            {
              href: tabHref(null),
              label: t("common.all"),
              isActive: type === null,
            },
            {
              href: tabHref("room"),
              label: t("calendar.rooms"),
              isActive: type === "room",
            },
            {
              href: tabHref("equipment"),
              label: t("calendar.equipment"),
              isActive: type === "equipment",
            },
          ]}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          {type !== "equipment" && (
            <PaxFilter value={pax} query={query} facilities={facilities} />
          )}
          <form
            method="get"
            action="/resources"
            className="flex gap-2"
            role="search"
          >
            {type && <input type="hidden" name="type" value={type} />}
            {pax !== null && <input type="hidden" name="pax" value={pax} />}
            {facilities.map((facility) => (
              <input
                key={facility}
                type="hidden"
                name="facility"
                value={facility}
              />
            ))}
            <Input
              name="q"
              type="search"
              defaultValue={query}
              placeholder={t("resourcesPage.searchPlaceholder")}
              aria-label={t("common.search")}
              className="h-10 md:w-64"
            />
            <Button
              type="submit"
              variant="outline"
              size="icon"
              aria-label={t("common.search")}
            >
              <Search aria-hidden />
            </Button>
          </form>
        </div>
      </div>

      {type !== "equipment" && facilityOptions.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-labelledby="facility-filter-label"
        >
          <span
            id="facility-filter-label"
            className="text-sm text-muted-foreground"
          >
            {t("resourcesPage.facilityFilter")}
          </span>
          {facilityOptions.map((facility) => {
            const isSelected = facilities.includes(facility);
            return (
              <Link
                key={facility}
                href={facilityHref(facility)}
                aria-current={isSelected ? "true" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  isSelected
                    ? "border-primary bg-primary-soft font-medium text-primary dark:text-foreground"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {isSelected && <Check className="size-3.5" aria-hidden />}
                {facility}
              </Link>
            );
          })}
          {facilities.length > 0 && (
            <Link
              href={resourcesHref({ type: "room", facilities: [] })}
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {t("resourcesPage.clearFacilities")}
            </Link>
          )}
        </div>
      )}

      {cards.length === 0 ? (
        <EmptyState
          icon={Search}
          title={
            isRoomFilterActive && !query
              ? t("resourcesPage.emptyRoomFilter")
              : t("resourcesPage.empty")
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <li key={card.id} data-reveal>
              <Card className="h-full transition-[box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0">
                <CardContent className="flex flex-col gap-3">
                  <ResourceImage
                    type={card.type}
                    name={card.name}
                    imageUrl={card.imageUrl}
                  />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="font-semibold">
                      {card.isActive ? (
                        <Link href={card.bookHref} className="hover:underline">
                          {card.name}
                        </Link>
                      ) : (
                        card.name
                      )}
                    </h2>
                    {card.isActive ? (
                      <AvailabilityIndicator
                        tone={card.indicator.tone}
                        text={card.indicator.text}
                      />
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-warning/40 bg-warning/10 text-foreground"
                      >
                        {t(`resourceStatus.${card.statusKey}`)}
                      </Badge>
                    )}
                  </div>
                  {card.meta.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      {card.meta.map(({ icon: Icon, text }) => (
                        <span
                          key={text}
                          className="inline-flex items-center gap-1.5"
                        >
                          <Icon className="size-4" aria-hidden />
                          {text}
                        </span>
                      ))}
                    </div>
                  )}
                  {card.details && (
                    <p className="text-sm text-muted-foreground">
                      {card.details}
                    </p>
                  )}
                  {card.note && (
                    <p className="text-sm text-warning">{card.note}</p>
                  )}
                </CardContent>
                <CardFooter className="mt-auto gap-2">
                  {card.isActive ? (
                    <Link href={card.bookHref} className={buttonVariants()}>
                      {t("resourcesPage.book")}
                    </Link>
                  ) : (
                    <Button disabled>{t("resourcesPage.book")}</Button>
                  )}
                  <Link
                    href={calendarHref(DEFAULT_CALENDAR_VIEW, today, {
                      type: card.type,
                      id: card.id,
                    })}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <CalendarDays aria-hidden />
                    {t("resourcesPage.viewCalendar")}
                  </Link>
                </CardFooter>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
