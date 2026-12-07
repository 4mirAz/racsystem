import { getTranslations } from "next-intl/server";

import { CalendarView } from "@/components/calendar/calendar-view";
import type { CalendarResourceOption } from "@/components/calendar/types";
import { PageHeader } from "@/components/layout/page-header";
import {
  ALL_ROOMS_SCOPE,
  DEFAULT_CALENDAR_VIEW,
  isCalendarView,
  parseCalendarScope,
  visibleDays,
} from "@/lib/calendar-view";
import { getCalendarEvents } from "@/lib/data/calendar";
import { listVisibleResources } from "@/lib/data/resources";
import { addDays, isLocalDate, localToInstant, toLocalDate } from "@/lib/datetime";
import { requireUser } from "@/lib/session";

// UC06. Staff dan Admin. Data ditapis ikut peranan dalam getCalendarEvents (server).
export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const user = await requireUser();
  const t = await getTranslations();
  const params = await searchParams;

  const now = new Date();
  const today = toLocalDate(now);
  const viewParam = firstValue(params.view);
  const view = isCalendarView(viewParam) ? viewParam : DEFAULT_CALENDAR_VIEW;
  const dateParam = firstValue(params.date);
  const date = isLocalDate(dateParam) ? dateParam : today;

  const { rooms, equipments } = await listVisibleResources();
  const resources: CalendarResourceOption[] = [
    ...rooms.map((room) => ({
      ref: { type: "room" as const, id: room.id },
      label: `${room.code} · ${room.name}`,
      name: room.name,
      shortLabel: room.code,
      capacity: room.capacity,
      status: room.status,
      totalUnits: null,
    })),
    ...equipments.map((item) => ({
      ref: { type: "equipment" as const, id: item.id },
      label: item.name,
      name: item.name,
      shortLabel: item.name,
      capacity: null,
      status: item.status,
      totalUnits: item.total_units,
    })),
  ];

  // Default Semua bilik. Sumber tidak wujud dalam URL juga jatuh ke Semua bilik.
  const requested = parseCalendarScope(firstValue(params.resource));
  const selected =
    requested && requested.type !== "rooms"
      ? (resources.find((option) => option.ref.type === requested.type && option.ref.id === requested.id) ?? null)
      : null;
  const scope = selected ? selected.ref : ALL_ROOMS_SCOPE;

  if (resources.length === 0) {
    return <PageHeader title={t("nav.calendar")} />;
  }

  const days = visibleDays(view, date);
  const events = await getCalendarEvents(
    scope,
    localToInstant(days[0], 0),
    localToInstant(addDays(days[days.length - 1], 1), 0),
  );

  return (
    <>
      <PageHeader title={t("nav.calendar")} />
      <CalendarView
        view={view}
        isViewExplicit={viewParam !== undefined}
        date={date}
        today={today}
        nowIso={now.toISOString()}
        scope={scope}
        selected={selected}
        resources={resources}
        events={events}
        viewerRole={user.role}
      />
    </>
  );
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
