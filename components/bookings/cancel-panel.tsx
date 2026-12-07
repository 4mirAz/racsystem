"use client";

import { useTranslations } from "next-intl";

import { adminCancel } from "@/actions/approvals";
import { cancelBooking, requestCancellation } from "@/actions/bookings";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";

// Mod dikira di server ikut BR9. Server Action semak semula peraturan yang sama.
export type CancelMode = "direct" | "request" | "admin";

export function CancelPanel({ reservationId, mode }: { reservationId: string; mode: CancelMode }) {
  const t = useTranslations("bookingDetail");

  if (mode === "admin") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">{t("adminCancelHelp")}</p>
        <ActionDialog
          trigger={<Button variant="destructive" className="w-fit">{t("adminCancel")}</Button>}
          title={t("cancelConfirmTitle")}
          description={t("cancelConfirmBody")}
          confirmLabel={t("confirmCancel")}
          confirmVariant="destructive"
          reason={{ label: t("adminReason"), required: false }}
          onConfirm={(reason) => adminCancel({ reservationId, reason })}
        />
      </div>
    );
  }

  if (mode === "direct") {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">{t("cancelHelp")}</p>
        <ActionDialog
          trigger={<Button variant="destructive" className="w-fit">{t("cancel")}</Button>}
          title={t("cancelConfirmTitle")}
          description={t("cancelConfirmBody")}
          confirmLabel={t("confirmCancel")}
          confirmVariant="destructive"
          reason={{ label: t("reasonOptional"), required: false }}
          onConfirm={(reason) => cancelBooking({ reservationId, reason })}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{t("requestHelp")}</p>
      <ActionDialog
        trigger={<Button variant="destructive" className="w-fit">{t("requestCancel")}</Button>}
        title={t("requestCancel")}
        description={t("requestHelp")}
        confirmLabel={t("sendRequest")}
        confirmVariant="destructive"
        reason={{ label: t("requestReason"), required: true }}
        onConfirm={(reason) => requestCancellation({ reservationId, reason })}
      />
    </div>
  );
}
