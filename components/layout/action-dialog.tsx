"use client";

import { useTranslations } from "next-intl";
import { type ReactElement, useId, useState, useTransition } from "react";
import { toast } from "sonner";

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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-result";

type ActionDialogProps = {
  trigger: ReactElement;
  title: string;
  description?: string;
  confirmLabel: string;
  confirmVariant?: "default" | "destructive";
  // Tanpa reason: dialog sahkan biasa. Dengan reason.required: butang sahkan dilumpuhkan selagi kosong (BR8).
  reason?: { label: string; help?: string; required: boolean };
  onConfirm: (reason: string) => Promise<ActionResult>;
};

// Dialog sahkan dengan medan sebab pilihan / wajib. Esc tutup dan fokus kembali ke butang asal.
export function ActionDialog({
  trigger,
  title,
  description,
  confirmLabel,
  confirmVariant = "default",
  reason,
  onConfirm,
}: ActionDialogProps) {
  const t = useTranslations();
  const reasonId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState("");
  const [isPending, startTransition] = useTransition();
  const isBlocked = reason?.required === true && text.trim().length === 0;

  function confirm() {
    startTransition(async () => {
      const result = await onConfirm(text.trim());
      if (result.ok) {
        // Mesej berjaya umum selepas tindakan disimpan
        toast.success(t("common.saved"));
        setIsOpen(false);
        setText("");
      } else {
        toast.error(t(result.errorKey, result.errorValues));
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {reason && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={reasonId} className="text-[13px]">
              {reason.label}
            </Label>
            <Textarea
              id={reasonId}
              value={text}
              rows={3}
              maxLength={1000}
              aria-required={reason.required || undefined}
              aria-describedby={reason.help ? `${reasonId}-help` : undefined}
              onChange={(event) => setText(event.target.value)}
            />
            {reason.help && (
              <p id={`${reasonId}-help`} className="text-xs text-muted-foreground">
                {reason.help}
              </p>
            )}
          </div>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t("common.cancel")}</DialogClose>
          <Button variant={confirmVariant} disabled={isBlocked || isPending} onClick={confirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
