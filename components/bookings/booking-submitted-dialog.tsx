"use client";

import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { StatusBadge } from "@/components/bookings/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// FR3.3: selepas hantar, tunjuk nombor rujukan dan status pending. Satu dialog untuk satu atau beberapa tarikh (FR3.8).
export function BookingSubmittedDialog({
  referenceNumbers,
  onClose,
}: {
  referenceNumbers: string[] | null;
  onClose: () => void;
}) {
  const t = useTranslations();
  const count = referenceNumbers?.length ?? 0;

  return (
    <Dialog open={referenceNumbers !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader className="items-center text-center">
          <span className="mb-1 flex size-12 items-center justify-center rounded-full bg-status-approved/15 text-status-approved">
            <CircleCheck aria-hidden className="size-7" />
          </span>
          <DialogTitle className="text-lg">{t("booking.submittedTitle")}</DialogTitle>
          <DialogDescription>
            {count > 1 ? t("booking.submittedHelpBatch", { count }) : t("booking.submittedHelp")}
          </DialogDescription>
        </DialogHeader>

        {count > 0 && (
          <div className="flex flex-col items-center gap-2 py-1">
            <ul aria-label={t("booking.referenceNumbers")} className="flex flex-col items-center gap-1">
              {referenceNumbers?.map((reference) => (
                <li
                  key={reference}
                  className={count > 1 ? "font-mono text-sm font-semibold" : "font-mono text-2xl font-semibold tracking-tight"}
                >
                  {reference}
                </li>
              ))}
            </ul>
            <StatusBadge status="pending" />
          </div>
        )}

        <DialogFooter className="sm:justify-center">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.close")}
          </Button>
          <Link href="/bookings" className={buttonVariants()}>
            {t("booking.viewMyBookings")}
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
