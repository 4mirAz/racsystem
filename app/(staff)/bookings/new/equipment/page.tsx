import { getTranslations } from "next-intl/server";

import { EquipmentBookingForm, type EquipmentBookingInitialValues } from "@/components/bookings/equipment-booking-form";
import { PhoneRequiredNotice } from "@/components/bookings/phone-required-notice";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { DEFAULT_DURATION_MINUTES, firstValue, nextAvailableSlot, parseQuantity, parseTime } from "@/lib/booking-params";
import { DAY_END_MINUTES } from "@/lib/calendar-view";
import { MAX_BOOKING_DATES } from "@/lib/constants";
import { listVisibleResources } from "@/lib/data/resources";
import { isLocalDate, toLocalDate, toLocalMinutes } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import { TITLE_MAX_LENGTH } from "@/lib/validations";

// FR3.1 dan FR3.8: peralatan sahaja. Parameter: ?date&dates&start&end&equipment&qty&title (dates dipisah koma)
export default async function EquipmentBookingPage({ searchParams }: PageProps<"/bookings/new/equipment">) {
  const user = await requireUser();
  if (user.role !== "staff") return <NoAccess />;

  const t = await getTranslations("booking");
  // FR2.1 (PRD v2.27): telefon wajib sebelum menempah
  if (!user.phone?.trim()) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={t("equipmentFormTitle")} description={t("equipmentFormDescription")} />
        <PhoneRequiredNotice />
      </div>
    );
  }
  const params = await searchParams;
  const { equipments } = await listVisibleResources();

  const now = new Date();
  const today = toLocalDate(now);
  const fallback = nextAvailableSlot(today, toLocalMinutes(now));
  const dateParam = firstValue(params.date);
  const date = isLocalDate(dateParam) && dateParam >= today ? dateParam : fallback.date;
  const extraDates = (firstValue(params.dates) ?? "")
    .split(",")
    .filter((value) => isLocalDate(value) && value >= today);
  const dates = [...new Set([date, ...extraDates])].sort().slice(0, MAX_BOOKING_DATES);
  const startMinutes = parseTime(firstValue(params.start)) ?? fallback.startMinutes;
  const endParam = parseTime(firstValue(params.end));
  const endMinutes =
    endParam !== null && endParam > startMinutes ? endParam : Math.min(startMinutes + DEFAULT_DURATION_MINUTES, DAY_END_MINUTES);

  // Pra-pilih hanya equipment aktif (BR6)
  const preselected = equipments.find((item) => item.id === firstValue(params.equipment) && item.status === "active");
  const initial: EquipmentBookingInitialValues = {
    dates,
    startMinutes,
    endMinutes,
    quantities: preselected ? { [preselected.id]: parseQuantity(firstValue(params.qty), preselected.total_units) } : {},
    title: (firstValue(params.title) ?? "").slice(0, TITLE_MAX_LENGTH),
  };

  return (
    <>
      <PageHeader title={t("equipmentFormTitle")} description={t("equipmentFormDescription")} />
      <EquipmentBookingForm
        today={today}
        initial={initial}
        equipments={equipments.map((item) => ({
          id: item.id,
          name: item.name,
          specs: item.specs,
          totalUnits: item.total_units,
          status: item.status,
        }))}
      />
    </>
  );
}
