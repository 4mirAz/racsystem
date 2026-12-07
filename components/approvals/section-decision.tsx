"use client";

import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { decideSection } from "@/actions/approvals";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";

// FR9.1: lulus / tolak setiap bahagian secara bebas. Tolak wajib ada sebab (BR8):
// butang Confirm Reject dilumpuhkan selagi kosong, dan server tolak jika kosong.
export function SectionDecision({ sectionId, sectionLabel }: { sectionId: string; sectionLabel: string }) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  function approve() {
    startTransition(async () => {
      const result = await decideSection({ sectionId, decision: "approved", reason: "" });
      if (result.ok) toast.success(t("common.saved"));
      else toast.error(t(result.errorKey));
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button disabled={isPending} onClick={approve}>
        <Check aria-hidden />
        {t("approvals.approve")}
      </Button>
      <ActionDialog
        trigger={
          <Button variant="destructive">
            <X aria-hidden />
            {t("approvals.reject")}
          </Button>
        }
        title={t("approvals.rejectTitle", { section: sectionLabel })}
        confirmLabel={t("approvals.confirmReject")}
        confirmVariant="destructive"
        reason={{ label: t("approvals.rejectReason"), help: t("approvals.rejectReasonHelp"), required: true }}
        onConfirm={(reason) => decideSection({ sectionId, decision: "rejected", reason })}
      />
    </div>
  );
}
