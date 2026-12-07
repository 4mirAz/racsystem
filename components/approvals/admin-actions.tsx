"use client";

import { PackageCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { adminCancel, confirmReturn } from "@/actions/approvals";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";

// FR9.2: sahkan permohonan batal
export function ConfirmCancellationButton({ reservationId, reference }: { reservationId: string; reference: string }) {
  const t = useTranslations("approvals");
  return (
    <ActionDialog
      trigger={<Button variant="destructive">{t("confirmCancellation")}</Button>}
      title={t("confirmCancellationTitle", { reference })}
      description={t("confirmCancellationBody")}
      confirmLabel={t("confirmCancellation")}
      confirmVariant="destructive"
      onConfirm={() => adminCancel({ reservationId, reason: "" })}
    />
  );
}

// FR9.3: hanya Admin nampak dan boleh tekan Confirm Return
export function ConfirmReturnButton({ itemId }: { itemId: string }) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const result = await confirmReturn({ itemId });
          if (result.ok) toast.success(t("common.saved"));
          else toast.error(t(result.errorKey));
        })
      }
    >
      <PackageCheck aria-hidden />
      {t("approvals.confirmReturn")}
    </Button>
  );
}
