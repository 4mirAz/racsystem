"use client";

import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { saveResource } from "@/actions/resources";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RESOURCE_STATUSES, type ResourceStatus } from "@/lib/constants";
import { compressImage } from "@/lib/image-compress";
import type { Equipment, Room } from "@/lib/types";
import { resourceFormSchema } from "@/lib/validations";

type ResourceFormDialogProps =
  | { type: "room"; resource: Room | null }
  | { type: "equipment"; resource: Equipment | null };

// FR8.1 / FR8.2: tambah atau kemas kini bilik / equipment. Satu dialog untuk kedua-dua jenis.
export function ResourceFormDialog(props: ResourceFormDialogProps) {
  const t = useTranslations();
  const idPrefix = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [showErrors, setShowErrors] = useState(false);
  const [imageNote, setImageNote] = useState<string | null>(null);

  const room = props.type === "room" ? props.resource : null;
  const item = props.type === "equipment" ? props.resource : null;
  const isEdit = props.resource !== null;

  const [name, setName] = useState(props.resource?.name ?? "");
  const [status, setStatus] = useState<ResourceStatus>(props.resource?.status ?? "active");
  const [capacity, setCapacity] = useState(String(room?.capacity ?? ""));
  const [floor, setFloor] = useState(String(room?.floor ?? "1"));
  const [location, setLocation] = useState(room?.location ?? "");
  const [facilities, setFacilities] = useState(room?.facilities.join(", ") ?? "");
  const [totalUnits, setTotalUnits] = useState(String(item?.total_units ?? ""));
  const [specs, setSpecs] = useState(item?.specs ?? "");

  const payload =
    props.type === "room"
      ? {
          type: "room" as const,
          id: room?.id ?? null,
          name,
          status,
          capacity: Number(capacity),
          floor: Number(floor),
          location,
          facilities: facilities.split(",").map((value) => value.trim()).filter(Boolean),
        }
      : { type: "equipment" as const, id: item?.id ?? null, name, status, totalUnits: Number(totalUnits), specs };

  const parsed = resourceFormSchema.safeParse(payload);
  const invalidFields = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])));
  const errorFor = (field: string, messageKey: "nameRequired" | "positiveNumber" | "floorRange") =>
    showErrors && invalidFields.has(field) ? t(`manageResources.errors.${messageKey}`) : null;

  async function handleImage(file: File | undefined) {
    if (!file) return setImageNote(null);
    const blob = await compressImage(file);
    setImageNote(
      blob
        ? t("manageResources.imageReady", { size: `${Math.round(blob.size / 1024)} KB` })
        : t("manageResources.imageTooLarge"),
    );
  }

  function save() {
    if (!parsed.success) {
      setShowErrors(true);
      return;
    }
    startTransition(async () => {
      const result = await saveResource(parsed.data);
      if (result.ok) {
        toast.success(t("common.saved"));
        setIsOpen(false);
      } else {
        toast.error(t(result.errorKey, result.errorValues));
      }
    });
  }

  const title = isEdit
    ? t(props.type === "room" ? "manageResources.editRoom" : "manageResources.editEquipment")
    : t(props.type === "room" ? "manageResources.addRoom" : "manageResources.addEquipment");
  const fieldId = (field: string) => `${idPrefix}-${field}`;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger
        render={
          isEdit ? (
            <Button variant="ghost" size="sm">
              <Pencil aria-hidden />
              {t("manageResources.edit")}
            </Button>
          ) : (
            <Button>
              <Plus aria-hidden />
              {title}
            </Button>
          )
        }
      />
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <FormField id={fieldId("name")} label={t("manageResources.name")} error={errorFor("name", "nameRequired")}>
            <Input id={fieldId("name")} value={name} maxLength={100} aria-required className="h-10" onChange={(event) => setName(event.target.value)} />
          </FormField>

          {props.type === "room" ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <FormField id={fieldId("capacity")} label={t("manageResources.capacity")} error={errorFor("capacity", "positiveNumber")}>
                  <Input id={fieldId("capacity")} type="number" min={1} value={capacity} aria-required className="h-10" onChange={(event) => setCapacity(event.target.value)} />
                </FormField>
                <FormField id={fieldId("floor")} label={t("manageResources.floor")} error={errorFor("floor", "floorRange")}>
                  <Input id={fieldId("floor")} type="number" min={1} max={4} value={floor} className="h-10" onChange={(event) => setFloor(event.target.value)} />
                </FormField>
              </div>
              <FormField id={fieldId("location")} label={t("manageResources.location")}>
                <Input id={fieldId("location")} value={location} maxLength={100} className="h-10" onChange={(event) => setLocation(event.target.value)} />
              </FormField>
              <FormField id={fieldId("facilities")} label={t("manageResources.facilities")} hint={t("manageResources.facilitiesHint")}>
                <Input id={fieldId("facilities")} value={facilities} className="h-10" onChange={(event) => setFacilities(event.target.value)} />
              </FormField>
            </>
          ) : (
            <>
              <FormField id={fieldId("units")} label={t("manageResources.totalUnits")} error={errorFor("totalUnits", "positiveNumber")}>
                <Input id={fieldId("units")} type="number" min={1} value={totalUnits} aria-required className="h-10" onChange={(event) => setTotalUnits(event.target.value)} />
              </FormField>
              <FormField id={fieldId("specs")} label={t("manageResources.specs")}>
                <Textarea id={fieldId("specs")} value={specs} maxLength={300} rows={2} onChange={(event) => setSpecs(event.target.value)} />
              </FormField>
            </>
          )}

          <FormField id={fieldId("status")} label={t("manageResources.status")}>
            {/* Select natif: senarai pendek 4 nilai, kekal boleh diguna dengan papan kekunci */}
            <select
              id={fieldId("status")}
              value={status}
              onChange={(event) => setStatus(event.target.value as ResourceStatus)}
              className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            >
              {RESOURCE_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {t(`resourceStatus.${option}`)}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id={fieldId("image")} label={t("manageResources.image")} hint={imageNote ?? t("manageResources.imageHint")}>
            <Input
              id={fieldId("image")}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="h-10"
              onChange={(event) => void handleImage(event.target.files?.[0])}
            />
          </FormField>
        </div>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t("common.cancel")}</DialogClose>
          <Button disabled={isPending} onClick={save}>
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FormField({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-[13px]">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
