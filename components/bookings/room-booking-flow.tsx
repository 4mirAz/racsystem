"use client";

import { CircleAlert, Laptop } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { submitBooking, submitBookingBatch, type SubmittedBookings, updateBooking } from "@/actions/bookings";
import { BookingSubmittedDialog } from "@/components/bookings/booking-submitted-dialog";
import { joinWaitingList } from "@/actions/waiting-list";
import { useNow } from "@/components/calendar/use-now";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { MessageKey } from "@/lib/action-result";
import {
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  newBookingHref,
} from "@/lib/calendar-view";
import {
  BOOKING_MAX_MINUTES,
  MAX_BOOKING_DATES,
  REFRESHMENT_PROVIDERS,
  type RefreshmentProvider,
} from "@/lib/constants";
import {
  type LocalDate,
  localDateToDisplayDate,
  minutesToTimeLabel,
  toLocalDate,
  toLocalMinutes,
} from "@/lib/datetime";
import {
  type BookingRequest,
  bookingRequestSchema,
  checkBookingRules,
  PURPOSE_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from "@/lib/validations";

import { BookingSummary } from "./booking-summary";
import { ConflictAlert } from "./conflict-alert";
import { EquipmentAddOns } from "./equipment-add-ons";
import type {
  BookingEditTarget,
  ConflictSummary,
  EquipmentOption,
  RoomOption,
} from "./form-types";
import {
  type BusyInterval,
  buildSlots,
  DateStrip,
  nextSelection,
  type Slot,
  SlotGrid,
} from "./slot-picker";
import { useAvailability } from "./use-availability";

const SLOTS_ID = "room-slots";
const TITLE_ID = "room-booking-title";
const ADD_ON_ID = "room-add-equipment";
const REFRESHMENT_ID = "room-booking-refreshment";
const NO_REFRESHMENT = "none";

type Selection = { startMinutes: number; endMinutes: number };
type BusyOnDate = { date: LocalDate; range: Selection };

type RoomBookingFlowProps = {
  room: RoomOption;
  equipments: EquipmentOption[];
  busy: BusyInterval[];
  dates: LocalDate[];
  today: LocalDate;
  nowIso: string;
  initial: {
    date: LocalDate;
    selection: Selection | null;
    title: string;
    purpose?: string;
    refreshment?: RefreshmentProvider | null;
    quantities?: Record<string, number>;
  };
  // FR3.10 (PRD v2.24): mod edit. Satu tarikh sahaja, simpan melalui updateBooking.
  edit?: BookingEditTarget;
};

// FR3.1 dan FR3.8: pilih satu atau beberapa tarikh, slot sama untuk semua, add-on peralatan, hantar
export function RoomBookingFlow({
  room,
  equipments,
  busy,
  dates,
  today,
  nowIso,
  initial,
  edit,
}: RoomBookingFlowProps) {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
  const now = useNow(nowIso);
  const [isSubmitting, startSubmit] = useTransition();
  // FR3.3: nombor rujukan tempahan yang baru dihantar; bukan null = dialog dibuka
  const [submitted, setSubmitted] = useState<SubmittedBookings | null>(null);
  const [isJoining, startJoin] = useTransition();

  const [selectedDates, setSelectedDates] = useState<LocalDate[]>([
    initial.date,
  ]);
  const [isMultiple, setIsMultiple] = useState(false);
  const [selection, setSelection] = useState<Selection | null>(
    initial.selection,
  );
  const [busyPick, setBusyPick] = useState<BusyOnDate[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>(
    initial.quantities ?? {},
  );
  const [title, setTitle] = useState(initial.title);
  const [purpose, setPurpose] = useState(initial.purpose ?? "");
  const [refreshment, setRefreshment] = useState<RefreshmentProvider | null>(
    initial.refreshment ?? null,
  );
  const [error, setError] = useState<{
    target: "time" | "title";
    key: MessageKey;
  } | null>(null);

  const slots = buildSlots(selectedDates, busy, now);
  const equipmentLines = equipments
    .filter((item) => (quantities[item.id] ?? 0) > 0)
    .map((item) => ({ item, quantity: quantities[item.id] }));

  // Semakan semula semasa isi: slot mungkin diambil orang lain selepas halaman dibuka
  const { availability, byDate, isChecking } = useAvailability({
    dates: selectedDates,
    startMinutes: selection?.startMinutes ?? 0,
    endMinutes: selection?.endMinutes ?? 0,
    roomId: room.id,
    equipmentIds: equipments
      .filter((item) => item.status === "active")
      .map((item) => item.id),
    excludeReservationId: edit?.reservationId ?? null,
  });
  const conflict: ConflictSummary = {
    room: selection && availability?.roomAvailable === false ? room : null,
    equipment: equipmentLines.flatMap(({ item, quantity }) => {
      const remaining = availability?.equipment.find(
        (entry) => entry.equipmentId === item.id,
      )?.remainingUnits;
      return remaining !== undefined && quantity > remaining
        ? [{ item, requested: quantity, remaining }]
        : [];
    }),
  };
  const hasConflict = conflict.room !== null || conflict.equipment.length > 0;
  const conflictDates =
    selection && byDate && selectedDates.length > 1
      ? selectedDates.filter((date) => {
          const result = byDate[date];
          if (result.roomAvailable === false) return true;
          return equipmentLines.some(({ item, quantity }) => {
            const remaining = result.equipment.find(
              (entry) => entry.equipmentId === item.id,
            )?.remainingUnits;
            return remaining !== undefined && quantity > remaining;
          });
        })
      : [];
  // FR3.8 (PRD v2.27): sebahagian tarikh bertindih, tarikh lain masih boleh dihantar
  const openDateCount = selectedDates.length - conflictDates.length;
  const isPartialConflict = !edit && conflictDates.length > 0 && openDateCount > 0;
  const blocksSubmit = hasConflict && !isPartialConflict;

  // FR3.1: tukar ke borang peralatan sahaja dengan tarikh dan masa yang sama
  const equipmentOnlyHref = buildEquipmentOnlyHref(selectedDates, selection);

  function formatDate(date: LocalDate) {
    return format.dateTime(localDateToDisplayDate(date), {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  function resetSlot() {
    setSelection(null);
    setBusyPick([]);
    setError(null);
  }

  // Mod satu hari: ganti tarikh. Mod beberapa hari: togol, sekurang-kurangnya satu, had MAX_BOOKING_DATES.
  function pickDate(date: LocalDate) {
    if (!isMultiple) {
      if (selectedDates.length === 1 && selectedDates[0] === date) return;
      setSelectedDates([date]);
      resetSlot();
      return;
    }
    if (selectedDates.includes(date)) {
      if (selectedDates.length === 1) return;
      setSelectedDates(selectedDates.filter((entry) => entry !== date));
    } else {
      if (selectedDates.length >= MAX_BOOKING_DATES) {
        toast.error(t("booking.multiDayLimit", { max: MAX_BOOKING_DATES }));
        return;
      }
      setSelectedDates([...selectedDates, date].sort());
    }
    resetSlot();
  }

  function toggleMultiple(checked: boolean) {
    setIsMultiple(checked);
    if (!checked && selectedDates.length > 1) {
      setSelectedDates([selectedDates[0]]);
      resetSlot();
    }
  }

  function pickSlot(slot: Slot) {
    setError(null);
    if (slot.state === "busy") {
      setBusyPick(
        slot.busy.map((hit) => ({
          date: hit.date,
          range: busyRangeOnDate(hit.interval, hit.date),
        })),
      );
      return;
    }
    setBusyPick([]);
    setSelection((current) =>
      nextSelection(slots, current, slot, BOOKING_MAX_MINUTES),
    );
  }

  // Satu permintaan senarai menunggu bagi setiap tarikh (FR7 berfungsi per tarikh)
  function handleJoinWaitingList(entries: BusyOnDate[]) {
    if (entries.length === 0) return;
    startJoin(async () => {
      const results = await Promise.all(
        entries.map(({ date, range }) =>
          joinWaitingList({
            date,
            ...range,
            resources: [{ type: "room", id: room.id }],
          }),
        ),
      );
      const failed = results.find((result) => !result.ok);
      if (failed && !failed.ok) toast.error(t(failed.errorKey));
      else toast.success(t("waiting.joined"));
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection) {
      setError({ target: "time", key: "booking.noSlotSelected" });
      document.getElementById(SLOTS_ID)?.focus();
      return;
    }
    const shared = {
      title,
      purpose,
      startMinutes: selection.startMinutes,
      endMinutes: selection.endMinutes,
      roomId: room.id,
      refreshmentProvider: refreshment,
      equipment: equipmentLines.map(({ item, quantity }) => ({
        equipmentId: item.id,
        quantity,
      })),
    };
    const requests: BookingRequest[] = selectedDates.map((date) => ({
      ...shared,
      date,
    }));
    if (
      !requests.every(
        (request) => bookingRequestSchema.safeParse(request).success,
      )
    ) {
      toast.error(t("errors.invalidInput"));
      return;
    }
    const clientNow = new Date();
    const ruleError = requests
      .map((request) => checkBookingRules(request, clientNow))
      .find((entry) => entry !== null);
    if (ruleError) {
      const target = ruleError.field === "title" ? "title" : "time";
      setError({ target, key: `booking.errors.${ruleError.messageKey}` });
      document
        .getElementById(target === "title" ? TITLE_ID : SLOTS_ID)
        ?.focus();
      return;
    }
    if (blocksSubmit) {
      document.getElementById("booking-conflict")?.focus();
      return;
    }
    if (edit) {
      startSubmit(async () => {
        const result = await updateBooking({
          ...requests[0],
          reservationId: edit.reservationId,
        });
        if (result.ok) {
          toast.success(t("bookingEdit.saved", { reference: edit.reference }));
          router.push(`/bookings/${edit.reservationId}`);
        } else {
          toast.error(t(result.errorKey));
        }
      });
      return;
    }
    startSubmit(async () => {
      // FR3.8 (PRD v2.27): tarikh bertindih dilangkau oleh server, tarikh lain dicipta
      const result =
        requests.length === 1
          ? await submitBooking(requests[0])
          : await submitBookingBatch({
              ...shared,
              dates: selectedDates,
            });
      if (result.ok) {
        setSubmitted(result.data);
      } else {
        toast.error(t(result.errorKey));
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("booking.pickSlot")}</CardTitle>
            <CardDescription>{t("booking.slotHint")}</CardDescription>
            {!edit && (
              <CardAction>
                <Link
                  href={equipmentOnlyHref}
                  className={buttonVariants({ variant: "outline" })}
                >
                  <Laptop aria-hidden />
                  {t("booking.equipmentOnlyLink")}
                </Link>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className={edit ? "hidden" : "flex flex-col gap-1"}>
              <Label className="w-fit cursor-pointer text-[13px]">
                <Switch checked={isMultiple} onCheckedChange={toggleMultiple} />
                {t("booking.multiDay")}
              </Label>
              {isMultiple && (
                <p className="text-xs text-muted-foreground">
                  {t("booking.multiDayHint", { max: MAX_BOOKING_DATES })}
                </p>
              )}
            </div>
            <DateStrip
              dates={dates}
              today={today}
              selected={selectedDates}
              isMultiple={isMultiple}
              onPick={pickDate}
            />
            <div id={SLOTS_ID} tabIndex={-1} className="outline-none">
              <SlotGrid
                slots={slots}
                selection={selection}
                onSelect={pickSlot}
              />
            </div>
            {error?.target === "time" && (
              <p className="text-sm text-danger" role="alert">
                {t(error.key)}
              </p>
            )}
            {busyPick.length > 0 && (
              <Alert>
                <CircleAlert aria-hidden />
                <AlertTitle>
                  {busyPick.length === 1
                    ? t("booking.busySlotTitle", {
                        start: minutesToTimeLabel(
                          busyPick[0].range.startMinutes,
                        ),
                        end: minutesToTimeLabel(busyPick[0].range.endMinutes),
                      })
                    : t("booking.busySlotMany", { count: busyPick.length })}
                </AlertTitle>
                <AlertDescription className="flex flex-col items-start gap-2">
                  {selectedDates.length > 1 && (
                    <ul className="list-disc pl-4">
                      {busyPick.map(({ date, range }) => (
                        <li key={date}>
                          {formatDate(date)},{" "}
                          {minutesToTimeLabel(range.startMinutes)} –{" "}
                          {minutesToTimeLabel(range.endMinutes)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {t("booking.busySlotHelp")}
                  <Button
                    type="button"
                    size="sm"
                    disabled={isJoining}
                    onClick={() => handleJoinWaitingList(busyPick)}
                  >
                    {t("waiting.join")}
                  </Button>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("booking.addOnsTitle")}</CardTitle>
            <CardDescription>{t("booking.addOnsHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            <EquipmentAddOns
              triggerId={ADD_ON_ID}
              equipments={equipments}
              quantities={quantities}
              availability={
                selection ? (availability?.equipment ?? null) : null
              }
              timeHint={selection ? null : t("booking.pickTimeFirst")}
              onChange={(equipmentId, quantity) =>
                setQuantities((current) => ({
                  ...current,
                  [equipmentId]: Math.max(0, quantity),
                }))
              }
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("booking.details")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={TITLE_ID} className="text-[13px]">
                {t("booking.title")}
              </Label>
              <Input
                id={TITLE_ID}
                value={title}
                maxLength={TITLE_MAX_LENGTH}
                placeholder={t("booking.titlePlaceholder")}
                aria-required
                aria-invalid={error?.target === "title" || undefined}
                className="h-10"
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (error?.target === "title") setError(null);
                }}
              />
              {error?.target === "title" && (
                <p className="text-sm text-danger" role="alert">
                  {t(error.key)}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="room-booking-purpose" className="text-[13px]">
                {t("booking.purpose")}
                <span className="font-normal text-muted-foreground">
                  ({t("booking.optional")})
                </span>
              </Label>
              <Textarea
                id="room-booking-purpose"
                value={purpose}
                maxLength={PURPOSE_MAX_LENGTH}
                rows={3}
                onChange={(event) => setPurpose(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={REFRESHMENT_ID} className="text-[13px]">
                {t("booking.refreshment")}
                <span className="font-normal text-muted-foreground">
                  ({t("booking.optional")})
                </span>
              </Label>
              <Select
                items={{
                  [NO_REFRESHMENT]: t("booking.refreshmentNone"),
                  ...Object.fromEntries(
                    REFRESHMENT_PROVIDERS.map((value) => [
                      value,
                      t(`refreshmentProviders.${value}`),
                    ]),
                  ),
                }}
                value={refreshment ?? NO_REFRESHMENT}
                onValueChange={(value) => {
                  const next = REFRESHMENT_PROVIDERS.find(
                    (provider) => provider === value,
                  );
                  setRefreshment(next ?? null);
                }}
              >
                <SelectTrigger
                  id={REFRESHMENT_ID}
                  className="h-10 w-full sm:w-72"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_REFRESHMENT}>
                    {t("booking.refreshmentNone")}
                  </SelectItem>
                  {REFRESHMENT_PROVIDERS.map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`refreshmentProviders.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-22 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle>{t("booking.summary")}</CardTitle>
          </CardHeader>
          <CardContent>
            {selection ? (
              <BookingSummary
                dates={selectedDates}
                startMinutes={selection.startMinutes}
                endMinutes={selection.endMinutes}
                room={room}
                refreshment={refreshment}
                equipmentLines={equipmentLines}
                isChecking={isChecking}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("booking.noSlotSelected")}
              </p>
            )}
          </CardContent>
        </Card>

        {hasConflict && (
          <ConflictAlert
            conflict={conflict}
            conflictDates={conflictDates.map(formatDate)}
            isPartial={isPartialConflict}
            isJoining={isJoining}
            onJoinWaitingList={() =>
              selection &&
              handleJoinWaitingList(
                (conflictDates.length > 0 ? conflictDates : selectedDates).map(
                  (date) => ({ date, range: selection }),
                ),
              )
            }
            onChangeTime={() => document.getElementById(SLOTS_ID)?.focus()}
          />
        )}

        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
          <Button
            type="submit"
            disabled={isSubmitting || blocksSubmit}
            className="sm:flex-1 lg:flex-none"
          >
            {edit
              ? isSubmitting
                ? t("bookingEdit.saving")
                : t("bookingEdit.save")
              : isSubmitting
                ? t("booking.submitting")
                : isPartialConflict
                  ? t("booking.submitOpenDates", { count: openDateCount })
                  : t("booking.submit")}
          </Button>
          <Link
            href={edit ? `/bookings/${edit.reservationId}` : "/resources?type=room"}
            className={buttonVariants({
              variant: "outline",
              className: "sm:flex-1 lg:flex-none",
            })}
          >
            {t("common.cancel")}
          </Link>
        </div>
      </div>
      <BookingSubmittedDialog
        submitted={submitted}
        onClose={() => {
          // Borang sudah dihantar: kembali ke Kalendar supaya tempahan sama tidak dihantar dua kali
          setSubmitted(null);
          router.push("/calendar");
        }}
      />
    </form>
  );
}

function buildEquipmentOnlyHref(
  dates: LocalDate[],
  selection: Selection | null,
): string {
  const href = selection
    ? newBookingHref({ date: dates[0], ...selection })
    : `/bookings/new/equipment?${new URLSearchParams({ date: dates[0] }).toString()}`;
  return dates.length > 1
    ? `${href}&${new URLSearchParams({ dates: dates.join(",") }).toString()}`
    : href;
}

// Julat tempahan penuh pada tarikh dipilih, dipotong pada waktu paparan 08:00 hingga 17:00
function busyRangeOnDate(interval: BusyInterval, date: LocalDate): Selection {
  const start = new Date(interval.startAt);
  const end = new Date(interval.endAt);
  return {
    startMinutes:
      toLocalDate(start) === date
        ? Math.max(toLocalMinutes(start), DAY_START_MINUTES)
        : DAY_START_MINUTES,
    endMinutes:
      toLocalDate(end) === date
        ? Math.min(toLocalMinutes(end), DAY_END_MINUTES)
        : DAY_END_MINUTES,
  };
}
