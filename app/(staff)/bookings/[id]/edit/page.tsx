import { ArrowLeft, CircleAlert } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EditRoomSwitcher } from "@/components/bookings/edit-room-switcher";
import { EquipmentBookingForm } from "@/components/bookings/equipment-booking-form";
import { RoomBookingFlow } from "@/components/bookings/room-booking-flow";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { firstValue } from "@/lib/booking-params";
import { getBookingDetail, isEditableBooking } from "@/lib/data/bookings";
import { getCalendarEvents } from "@/lib/data/calendar";
import { listVisibleResources } from "@/lib/data/resources";
import { addDays, daysInRange, type LocalDate, localToInstant, toLocalDate, toLocalMinutes } from "@/lib/datetime";
import { requireUser } from "@/lib/session";

const DATE_STRIP_DAYS = 14;

// FR3.10 (PRD v2.24): Staff ubah tempahan sendiri sebelum Admin membuat keputusan.
// Tempahan bilik guna pemilih slot (dengan pilihan tukar bilik), tempahan equipment sahaja guna borang equipment.
// Parameter: ?room=<id> untuk tukar bilik.
export default async function EditBookingPage({ params, searchParams }: PageProps<"/bookings/[id]/edit">) {
  const user = await requireUser();
  if (user.role !== "staff") return <NoAccess />;

  const { id } = await params;
  const query = await searchParams;
  const booking = await getBookingDetail(user, id);
  if (!booking) return <NoAccess />;

  const t = await getTranslations();
  const now = new Date();
  const backLink = (
    <Link href={`/bookings/${booking.id}`} className={buttonVariants({ variant: "outline" })}>
      <ArrowLeft aria-hidden />
      {t("bookingEdit.back")}
    </Link>
  );
  const header = (
    <PageHeader
      title={t("bookingEdit.title", { reference: booking.reference })}
      description={t("bookingEdit.help")}
      actions={backLink}
    />
  );

  if (!isEditableBooking(booking, user, now)) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertTitle>{t("bookingEdit.notEditableTitle")}</AlertTitle>
          <AlertDescription>{t("bookingEdit.errors.notEditable")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const start = new Date(booking.startAt);
  const end = new Date(booking.endAt);
  const date = toLocalDate(start);
  const selection = { startMinutes: toLocalMinutes(start), endMinutes: toLocalMinutes(end) };
  const roomItem = booking.sections.find((section) => section.type === "room")?.items[0];
  const equipmentItems = booking.sections.find((section) => section.type === "equipment")?.items ?? [];
  const quantities = Object.fromEntries(
    equipmentItems.flatMap((item) => (item.resourceId ? [[item.resourceId, item.quantity]] : [])),
  );

  const { rooms, equipments } = await listVisibleResources();
  const equipmentOptions = equipments.map((item) => ({
    id: item.id,
    name: item.name,
    specs: item.specs,
    totalUnits: item.total_units,
    status: item.status,
  }));
  const today = toLocalDate(now);

  // Tempahan equipment sahaja
  if (!roomItem?.resourceId) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <EquipmentBookingForm
          today={today}
          equipments={equipmentOptions}
          initial={{ dates: [date], ...selection, quantities, title: booking.title, purpose: booking.purpose ?? "" }}
          edit={{ reservationId: booking.id, reference: booking.reference }}
        />
      </div>
    );
  }

  // Bilik: bilik semasa, atau bilik aktif lain yang dipilih melalui ?room=
  const activeRooms = rooms.filter((room) => room.status === "active" || room.id === roomItem.resourceId);
  const requestedRoomId = firstValue(query.room);
  const room =
    activeRooms.find((candidate) => candidate.id === requestedRoomId && candidate.status === "active") ??
    activeRooms.find((candidate) => candidate.id === roomItem.resourceId);
  if (!room) return <NoAccess />;

  const dates = dateStripIncluding(today, date);
  const rangeEnd = addDays(dates[dates.length - 1], 1);
  // Tempahan ini sendiri tidak dikira sibuk supaya slotnya boleh dipilih semula
  const events = (
    await getCalendarEvents({ type: "room", id: room.id }, localToInstant(today, 0), localToInstant(rangeEnd, 0))
  ).filter((event) => event.reservationId !== booking.id);

  const roomOption = (candidate: (typeof rooms)[number]) => ({
    id: candidate.id,
    code: candidate.code,
    name: candidate.name,
    capacity: candidate.capacity,
    status: candidate.status,
  });

  return (
    <div className="flex flex-col gap-4">
      {header}
      <EditRoomSwitcher reservationId={booking.id} rooms={activeRooms.map(roomOption)} currentRoomId={room.id} />
      {room.status !== "active" && (
        <Alert>
          <CircleAlert aria-hidden />
          <AlertTitle>{t(`resourceStatus.${room.status}`)}</AlertTitle>
          <AlertDescription>{t("bookingEdit.roomNotActive")}</AlertDescription>
        </Alert>
      )}
      <RoomBookingFlow
        // Kunci ikut bilik supaya borang bermula semula bila bilik ditukar
        key={room.id}
        room={roomOption(room)}
        equipments={equipmentOptions}
        busy={events.map((event) => ({ startAt: event.startAt, endAt: event.endAt, isMine: event.isMine }))}
        dates={dates}
        today={today}
        nowIso={now.toISOString()}
        initial={{
          date,
          selection,
          title: booking.title,
          purpose: booking.purpose ?? "",
          refreshment: booking.refreshmentProvider,
          quantities,
        }}
        edit={{ reservationId: booking.id, reference: booking.reference }}
      />
    </div>
  );
}

// Jalur tarikh 14 hari dari hari ini, dipanjangkan supaya tarikh tempahan sentiasa kelihatan
function dateStripIncluding(today: LocalDate, date: LocalDate): LocalDate[] {
  let count = DATE_STRIP_DAYS;
  let dates = daysInRange(today, count);
  while (dates[dates.length - 1] < date && count < 400) {
    count += 7;
    dates = daysInRange(today, count);
  }
  return dates;
}
