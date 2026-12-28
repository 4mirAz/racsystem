import { Layers, MapPin, Users } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PhoneRequiredNotice } from "@/components/bookings/phone-required-notice";
import { RoomBookingFlow } from "@/components/bookings/room-booking-flow";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { firstValue, parseTime } from "@/lib/booking-params";
import { getCalendarEvents } from "@/lib/data/calendar";
import { listVisibleResources } from "@/lib/data/resources";
import { addDays, daysInRange, isLocalDate, localToInstant, toLocalDate } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import { TITLE_MAX_LENGTH } from "@/lib/validations";

const DATE_STRIP_DAYS = 14;

// FR3.1 (PRD v2.2): halaman slot satu bilik. Parameter: ?date&start&end&title
export default async function RoomBookingPage({ params, searchParams }: PageProps<"/bookings/new/room/[roomId]">) {
  const user = await requireUser();
  if (user.role !== "staff") return <NoAccess />;

  const t = await getTranslations();
  const { roomId } = await params;
  const query = await searchParams;
  const { rooms, equipments } = await listVisibleResources();
  const room = rooms.find((candidate) => candidate.id === roomId);
  if (!room) notFound();

  const now = new Date();
  const today = toLocalDate(now);
  const dates = daysInRange(today, DATE_STRIP_DAYS);
  const dateParam = firstValue(query.date);
  const date = isLocalDate(dateParam) && dates.includes(dateParam) ? dateParam : today;
  const start = parseTime(firstValue(query.start));
  const end = parseTime(firstValue(query.end));

  // Butiran orang lain dibuang di server (lib/data/calendar.ts); hanya masa sibuk dihantar ke pelayar
  const events = await getCalendarEvents(
    { type: "room", id: room.id },
    localToInstant(today, 0),
    localToInstant(addDays(today, DATE_STRIP_DAYS), 0),
  );

  const header = (
    <PageHeader
      title={`${room.code} · ${room.name}`}
      description={
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            {t("calendar.capacity", { count: room.capacity })}
          </span>
          {/* Lokasi sudah menyebut aras (contoh "Level 4"); aras hanya dipapar jika tiada lokasi */}
          {room.location ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {room.location}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-4" aria-hidden />
              {t("booking.floor", { floor: room.floor })}
            </span>
          )}
          {room.facilities.length > 0 && <span>{room.facilities.join(", ")}</span>}
        </span>
      }
    />
  );

  // BR6: bilik bukan active tidak boleh ditempah
  if (room.status !== "active") {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Alert>
          <AlertTitle>{t(`resourceStatus.${room.status}`)}</AlertTitle>
          <AlertDescription>{t("booking.errors.resourceNotActive")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // FR2.1 (PRD v2.27): telefon wajib sebelum menempah
  if (!user.phone?.trim()) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <PhoneRequiredNotice />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {header}
      <RoomBookingFlow
        room={{ id: room.id, code: room.code, name: room.name, capacity: room.capacity, status: room.status }}
        equipments={equipments.map((item) => ({
          id: item.id,
          name: item.name,
          specs: item.specs,
          totalUnits: item.total_units,
          status: item.status,
        }))}
        busy={events.map((event) => ({ startAt: event.startAt, endAt: event.endAt, isMine: event.isMine }))}
        dates={dates}
        today={today}
        nowIso={now.toISOString()}
        initial={{
          date,
          selection: start !== null && end !== null && end > start ? { startMinutes: start, endMinutes: end } : null,
          title: (firstValue(query.title) ?? "").slice(0, TITLE_MAX_LENGTH),
        }}
      />
    </div>
  );
}
