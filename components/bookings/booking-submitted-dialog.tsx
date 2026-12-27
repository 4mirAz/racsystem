"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import type { SubmittedBookings } from "@/actions/bookings";
import { StatusBadge } from "@/components/bookings/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { localDateToDisplayDate } from "@/lib/datetime";

// FR3.3: selepas hantar, tunjuk nombor rujukan dan status pending. Satu dialog untuk satu atau beberapa tarikh (FR3.8).
// PRD v2.27: tarikh yang bertindih dilangkau dan disenaraikan di sini.
export function BookingSubmittedDialog({
  submitted,
  onClose,
}: {
  submitted: SubmittedBookings | null;
  onClose: () => void;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const referenceNumbers = submitted?.referenceNumbers;
  const count = referenceNumbers?.length ?? 0;
  const skippedDates = (submitted?.skippedDates ?? []).map((date) =>
    format.dateTime(localDateToDisplayDate(date), { weekday: "short", day: "numeric", month: "short" }),
  );

  return (
    <Dialog open={submitted !== null} onOpenChange={(open) => !open && onClose()}>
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

        {skippedDates.length > 0 && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertTitle>{t("booking.skippedTitle", { count: skippedDates.length })}</AlertTitle>
            <AlertDescription>{t("booking.skippedHelp", { dates: skippedDates.join(", ") })}</AlertDescription>
          </Alert>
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
