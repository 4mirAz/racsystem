"use client";

import { Plus, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { scheduleMaintenance } from "@/actions/maintenance";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAINTENANCE_REASON_MAX } from "@/lib/constants";
import { maintenanceFormSchema } from "@/lib/validations";

type ResourceOption = { id: string; label: string };

type MaintenanceFormDialogProps = {
  resourceType: "room" | "equipment";
  resources: ResourceOption[];
  defaultDate: string; // LocalDate hari ini
};

// "HH:MM" -> minit dalam hari. Nilai kosong / tidak sah -> NaN, ditolak oleh Zod.
function timeToMinutes(value: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.NaN;
}

// FR8.6 (PRD v2.26): jadualkan penyelenggaraan satu bilik atau satu jenis peralatan.
export function MaintenanceFormDialog({ resourceType, resources, defaultDate }: MaintenanceFormDialogProps) {
  const t = useTranslations("maintenance");
  const tRoot = useTranslations();
  const idPrefix = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [showErrors, setShowErrors] = useState(false);

  const [resourceId, setResourceId] = useState("");
  const [startDate, setStartDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState("08:00");
  const [endDate, setEndDate] = useState(defaultDate);
  const [endTime, setEndTime] = useState("17:00");
  const [reason, setReason] = useState("");

  const payload = {
    resourceType,
    resourceId,
    startDate,
    startMinutes: timeToMinutes(startTime),
    endDate,
    endMinutes: timeToMinutes(endTime),
    reason,
  };
  const parsed = maintenanceFormSchema.safeParse(payload);
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])));
  const endBeforeStart =
    parsed.success && `${endDate}T${endTime}` <= `${startDate}T${startTime}`;
  const fieldId = (field: string) => `${idPrefix}-${field}`;
  const errorText = (fields: string[], message: string) =>
    showErrors && fields.some((field) => invalid.has(field)) ? message : null;

  function save() {
    if (!parsed.success || endBeforeStart) {
      setShowErrors(true);
      return;
    }
    startTransition(async () => {
      const result = await scheduleMaintenance(parsed.data);
      if (result.ok) {
        toast.success(
          result.data.cancelled > 0 ? t("savedWithCancelled", { count: result.data.cancelled }) : t("saved"),
        );
        setIsOpen(false);
        setResourceId("");
        setReason("");
        setShowErrors(false);
      } else {
        // Nilai borang dikekalkan supaya Admin boleh betulkan dan cuba lagi
        toast.error(tRoot(result.errorKey));
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        render={
          <Button>
            <Plus aria-hidden />
            {t("add")}
          </Button>
        }
      />
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("add")}</DialogTitle>
          <DialogDescription>{t(resourceType === "room" ? "formHelpRoom" : "formHelpEquipment")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <Field id={fieldId("resource")} label={t(resourceType === "room" ? "room" : "equipment")} error={errorText(["resourceId"], t("errors.resourceRequired"))}>
            {/* Select natif: sama seperti borang sumber, boleh diguna dengan papan kekunci */}
            <select
              id={fieldId("resource")}
              value={resourceId}
              aria-required
              onChange={(event) => setResourceId(event.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            >
              <option value="">{t("choose")}</option>
              {resources.map((resource) => (
                <option key={resource.id} value={resource.id}>
                  {resource.label}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field id={fieldId("start-date")} label={t("startDate")} error={errorText(["startDate"], t("errors.dateRequired"))}>
              <Input id={fieldId("start-date")} type="date" value={startDate} min={defaultDate} className="h-10" onChange={(event) => setStartDate(event.target.value)} />
            </Field>
            <Field id={fieldId("start-time")} label={t("startTime")} error={errorText(["startMinutes"], t("errors.timeRequired"))}>
              <Input id={fieldId("start-time")} type="time" step={900} value={startTime} className="h-10" onChange={(event) => setStartTime(event.target.value)} />
            </Field>
            <Field id={fieldId("end-date")} label={t("endDate")} error={errorText(["endDate"], t("errors.dateRequired"))}>
              <Input id={fieldId("end-date")} type="date" value={endDate} min={startDate || defaultDate} className="h-10" onChange={(event) => setEndDate(event.target.value)} />
            </Field>
            <Field
              id={fieldId("end-time")}
              label={t("endTime")}
              error={errorText(["endMinutes"], t("errors.timeRequired")) ?? (showErrors && endBeforeStart ? t("errors.endBeforeStart") : null)}
            >
              <Input id={fieldId("end-time")} type="time" step={900} value={endTime} className="h-10" onChange={(event) => setEndTime(event.target.value)} />
            </Field>
          </div>

          <Field id={fieldId("reason")} label={t("reason")} error={errorText(["reason"], t("errors.reasonRequired"))}>
            <Textarea
              id={fieldId("reason")}
              value={reason}
              rows={3}
              maxLength={MAINTENANCE_REASON_MAX}
              aria-required
              placeholder={t("reasonPlaceholder")}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>

          <p className="flex gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {t("cancelWarning")}
          </p>
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{tRoot("common.cancel")}</DialogClose>
          <Button disabled={isPending} onClick={save}>
            {isPending ? t("saving") : t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
