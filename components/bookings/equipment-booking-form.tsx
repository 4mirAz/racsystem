"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { submitBooking, submitBookingBatch, type SubmittedBookings, updateBooking } from "@/actions/bookings";
import { BookingSubmittedDialog } from "@/components/bookings/booking-submitted-dialog";
import { joinWaitingList } from "@/actions/waiting-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { DAY_END_MINUTES, timeOptions } from "@/lib/calendar-view";
import { MAX_BOOKING_DATES } from "@/lib/constants";
import { type LocalDate, localDateToDisplayDate } from "@/lib/datetime";
import type { ResourceRef } from "@/lib/types";
import {
  type BookingField,
  type BookingRequest,
  bookingRequestSchema,
  checkBookingRules,
  PURPOSE_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from "@/lib/validations";

import { BookingSummary } from "./booking-summary";
import { ConflictAlert } from "./conflict-alert";
import { DateField } from "./date-field";
import { EquipmentAddOns } from "./equipment-add-ons";
import { durationValues } from "./format-duration";
import type { BookingEditTarget, ConflictSummary, EquipmentOption } from "./form-types";
import { useAvailability } from "./use-availability";

const TIME_OPTIONS = timeOptions();
const START_OPTIONS = TIME_OPTIONS.slice(0, -1);
const END_OPTIONS = TIME_OPTIONS.slice(1);
const timeItems = Object.fromEntries(TIME_OPTIONS.map((option) => [String(option.value), option.label]));

const FIELD_IDS: Record<BookingField, string> = {
  title: "booking-title",
  date: "booking-date",
  time: "booking-start",
  resources: "booking-add-equipment",
};

export type EquipmentBookingInitialValues = {
  dates: LocalDate[];
  startMinutes: number;
  endMinutes: number;
  quantities: Record<string, number>;
  title: string;
  purpose?: string;
};

type EquipmentBookingFormProps = {
  equipments: EquipmentOption[];
  today: LocalDate;
  initial: EquipmentBookingInitialValues;
  // FR3.10 (PRD v2.24): mod edit. Satu tarikh sahaja, simpan melalui updateBooking.
  edit?: BookingEditTarget;
};

// FR3.1 dan FR3.8: tempahan peralatan sahaja untuk satu atau beberapa tarikh. Susunan ikut DESIGN_SYSTEM Section 8.
export function EquipmentBookingForm({ equipments, today, initial, edit }: EquipmentBookingFormProps) {
  const t = useTranslations();
  const format = useFormatter();
  const router = useRouter();
  const [isSubmitting, startSubmit] = useTransition();
  // FR3.3: nombor rujukan tempahan yang baru dihantar; bukan null = dialog dibuka
  const [submitted, setSubmitted] = useState<SubmittedBookings | null>(null);
  const [isJoining, startJoin] = useTransition();

  const [title, setTitle] = useState(initial.title);
  const [purpose, setPurpose] = useState(initial.purpose ?? "");
  const [dates, setDates] = useState<LocalDate[]>(initial.dates);
  const [isMultiple, setIsMultiple] = useState(initial.dates.length > 1);
  const [startMinutes, setStartMinutes] = useState(initial.startMinutes);
  const [endMinutes, setEndMinutes] = useState(initial.endMinutes);
  const [quantities, setQuantities] = useState(initial.quantities);
  const [fieldError, setFieldError] = useState<{ field: BookingField; key: MessageKey } | null>(null);

  const equipmentLines = equipments
    .filter((item) => (quantities[item.id] ?? 0) > 0)
    .map((item) => ({ item, quantity: quantities[item.id] }));

  const { availability, byDate, isChecking } = useAvailability({
    dates,
    startMinutes,
    endMinutes,
    roomId: null,
    equipmentIds: equipments.filter((item) => item.status === "active").map((item) => item.id),
    excludeReservationId: edit?.reservationId ?? null,
  });

  const conflict = findConflicts(availability, equipmentLines);
  const hasConflict = conflict.room !== null || conflict.equipment.length > 0;
  const conflictDates =
    byDate && dates.length > 1
      ? dates.filter((date) => findConflicts(byDate[date], equipmentLines).equipment.length > 0)
      : [];
  // FR3.8 (PRD v2.27): sebahagian tarikh bertindih, tarikh lain masih boleh dihantar
  const openDateCount = dates.length - conflictDates.length;
  const isPartialConflict = !edit && conflictDates.length > 0 && openDateCount > 0;
  const blocksSubmit = hasConflict && !isPartialConflict;

  function formatDate(date: LocalDate) {
    return format.dateTime(localDateToDisplayDate(date), { weekday: "short", day: "numeric", month: "short" });
  }

  function toggleMultiple(checked: boolean) {
    setIsMultiple(checked);
    if (!checked && dates.length > 1) setDates([dates[0]]);
    clearError("date");
  }

  function clearError(field: BookingField) {
    if (fieldError?.field === field) setFieldError(null);
  }

  const shared = {
    title,
    purpose,
    startMinutes,
    endMinutes,
    roomId: null,
    equipment: equipmentLines.map(({ item, quantity }) => ({ equipmentId: item.id, quantity })),
  };

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requests: BookingRequest[] = dates.map((date) => ({ ...shared, date }));

    if (!requests.every((request) => bookingRequestSchema.safeParse(request).success)) {
      toast.error(t("errors.invalidInput"));
      return;
    }
    // FR3.2: semak ikut urutan untuk setiap tarikh, papar ralat pertama di bawah medan berkaitan
    const clientNow = new Date();
    const ruleError = requests.map((request) => checkBookingRules(request, clientNow)).find((entry) => entry !== null);
    if (ruleError) {
      setFieldError({ field: ruleError.field, key: `booking.errors.${ruleError.messageKey}` });
      document.getElementById(FIELD_IDS[ruleError.field])?.focus();
      return;
    }
    if (blocksSubmit) {
      document.getElementById("booking-conflict")?.focus();
      return;
    }

    if (edit) {
      startSubmit(async () => {
        const result = await updateBooking({ ...requests[0], reservationId: edit.reservationId });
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
          : await submitBookingBatch({ ...shared, dates });
      if (result.ok) {
        setSubmitted(result.data);
      } else {
        toast.error(t(result.errorKey));
      }
    });
  }

  function handleJoinWaitingList() {
    const resources: ResourceRef[] = conflict.equipment.map(({ item }) => ({ type: "equipment" as const, id: item.id }));
    const waitDates = conflictDates.length > 0 ? conflictDates : dates;
    startJoin(async () => {
      const results = await Promise.all(
        waitDates.map((date) => joinWaitingList({ date, startMinutes, endMinutes, resources })),
      );
      const failed = results.find((result) => !result.ok);
      if (failed && !failed.ok) toast.error(t(failed.errorKey));
      else toast.success(t("waiting.joined"));
    });
  }

  const errorFor = (field: BookingField) => (fieldError?.field === field ? t(fieldError.key) : null);

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <CardContent className="flex flex-col gap-6">
          {/* 1. Tajuk */}
          <Field id={FIELD_IDS.title} label={t("booking.title")} error={errorFor("title")}>
            <Input
              id={FIELD_IDS.title}
              value={title}
              maxLength={TITLE_MAX_LENGTH}
              placeholder={t("booking.titlePlaceholder")}
              aria-required
              aria-invalid={fieldError?.field === "title" || undefined}
              aria-describedby={fieldError?.field === "title" ? `${FIELD_IDS.title}-error` : undefined}
              className="h-10"
              onChange={(event) => {
                setTitle(event.target.value);
                clearError("title");
              }}
            />
          </Field>

          {/* 2. Tujuan */}
          <Field id="booking-purpose" label={t("booking.purpose")} optionalLabel={t("booking.optional")}>
            <Textarea
              id="booking-purpose"
              value={purpose}
              maxLength={PURPOSE_MAX_LENGTH}
              rows={3}
              onChange={(event) => setPurpose(event.target.value)}
            />
          </Field>

          {/* 3. Tarikh */}
          <Field id={FIELD_IDS.date} label={t("booking.date")} error={errorFor("date")}>
            {!edit && (
              <Label className="w-fit cursor-pointer text-[13px] font-normal">
                <Switch checked={isMultiple} onCheckedChange={toggleMultiple} />
                {t("booking.multiDay")}
              </Label>
            )}
            {isMultiple && (
              <p className="text-xs text-muted-foreground">{t("booking.multiDayHint", { max: MAX_BOOKING_DATES })}</p>
            )}
            <DateField
              id={FIELD_IDS.date}
              values={dates}
              isMultiple={isMultiple}
              minDate={today}
              invalid={fieldError?.field === "date"}
              describedBy={fieldError?.field === "date" ? `${FIELD_IDS.date}-error` : undefined}
              onChange={(values) => {
                setDates(values);
                clearError("date");
                clearError("time");
              }}
            />
          </Field>

          {/* 4. Masa mula dan tamat */}
          <fieldset className="flex flex-col gap-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <TimeSelect
                id={FIELD_IDS.time}
                label={t("booking.startTime")}
                value={startMinutes}
                options={START_OPTIONS}
                invalid={fieldError?.field === "time"}
                onChange={(value) => {
                  setStartMinutes(value);
                  if (endMinutes <= value) setEndMinutes(Math.min(value + 60, DAY_END_MINUTES));
                  clearError("time");
                }}
              />
              <TimeSelect
                id="booking-end"
                label={t("booking.endTime")}
                value={endMinutes}
                options={END_OPTIONS}
                invalid={fieldError?.field === "time"}
                onChange={(value) => {
                  setEndMinutes(value);
                  clearError("time");
                }}
              />
            </div>
            <p className="text-sm">
              {endMinutes > startMinutes && t("booking.duration", { duration: t("booking.durationValue", durationValues(endMinutes - startMinutes)) })}
            </p>
            <p className="text-xs text-muted-foreground">{t("booking.timeHint")}</p>
            <FieldError id={`${FIELD_IDS.time}-error`} message={errorFor("time")} />
          </fieldset>

          {/* 5. Peralatan */}
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-medium">{t("booking.equipment")}</p>
            <p className="text-xs text-muted-foreground">{t("booking.equipmentHint")}</p>
            <EquipmentAddOns
              triggerId={FIELD_IDS.resources}
              equipments={equipments}
              quantities={quantities}
              availability={availability?.equipment ?? null}
              timeHint={null}
              invalid={fieldError?.field === "resources"}
              onChange={(equipmentId, quantity) => {
                setQuantities((current) => ({ ...current, [equipmentId]: Math.max(0, quantity) }));
                clearError("resources");
              }}
            />
            <FieldError id={`${FIELD_IDS.resources}-error`} message={errorFor("resources")} />
          </div>
        </CardContent>
      </Card>

      {/* 6. Ringkasan, 7. Hantar dan Batal */}
      <div className="flex flex-col gap-4 lg:sticky lg:top-22 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle>{t("booking.summary")}</CardTitle>
          </CardHeader>
          <CardContent>
            <BookingSummary
              dates={dates}
              startMinutes={startMinutes}
              endMinutes={endMinutes}
              room={null}
              equipmentLines={equipmentLines}
              isChecking={isChecking}
            />
          </CardContent>
        </Card>

        {hasConflict && (
          <ConflictAlert
            conflict={conflict}
            conflictDates={conflictDates.map(formatDate)}
            isPartial={isPartialConflict}
            isJoining={isJoining}
            onJoinWaitingList={handleJoinWaitingList}
            onChangeTime={() => document.getElementById(FIELD_IDS.time)?.focus()}
          />
        )}

        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
          <Button type="submit" disabled={isSubmitting || blocksSubmit} className="sm:flex-1 lg:flex-none">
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
          <Link href={edit ? `/bookings/${edit.reservationId}` : "/resources?type=equipment"} className={buttonVariants({ variant: "outline", className: "sm:flex-1 lg:flex-none" })}>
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

function findConflicts(
  availability: ReturnType<typeof useAvailability>["availability"] | undefined,
  equipmentLines: { item: EquipmentOption; quantity: number }[],
): ConflictSummary {
  if (!availability) return { room: null, equipment: [] };
  return {
    room: null,
    equipment: equipmentLines.flatMap(({ item, quantity }) => {
      const remaining = availability.equipment.find((entry) => entry.equipmentId === item.id)?.remainingUnits;
      return remaining !== undefined && quantity > remaining ? [{ item, requested: quantity, remaining }] : [];
    }),
  };
}

function Field({
  id,
  label,
  optionalLabel,
  error,
  children,
}: {
  id: string;
  label: string;
  optionalLabel?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-[13px]">
        {label}
        {optionalLabel && <span className="font-normal text-muted-foreground">({optionalLabel})</span>}
      </Label>
      {children}
      <FieldError id={`${id}-error`} message={error ?? null} />
    </div>
  );
}

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="text-sm text-danger" role="alert">
      {message}
    </p>
  );
}

function TimeSelect({
  id,
  label,
  value,
  options,
  invalid,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  options: { value: number; label: string }[];
  invalid: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-[13px]">
        {label}
      </Label>
      <Select
        items={timeItems}
        value={String(value)}
        onValueChange={(next) => {
          if (typeof next === "string") onChange(Number(next));
        }}
      >
        <SelectTrigger id={id} className="h-10 w-full" aria-invalid={invalid || undefined}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
