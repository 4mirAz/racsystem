"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { waitingListAction } from "@/actions/waiting-list";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";

// FR5.4: Claim & Book Now buka borang dengan butiran diisi. FR5.5: Leave Queue.
export function WaitingEntryActions({
  entryId,
  canClaim,
  canLeave,
  bookingHref,
}: {
  entryId: string;
  canClaim: boolean;
  canLeave: boolean;
  bookingHref: string;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [isClaiming, startClaim] = useTransition();

  function claim() {
    startClaim(async () => {
      const result = await waitingListAction({ entryId, action: "claim" });
      if (result.ok) router.push(bookingHref);
      else toast.error(t(result.errorKey));
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {canClaim && (
        <Button disabled={isClaiming} onClick={claim}>
          {t("waitingPage.claim")}
        </Button>
      )}
      {canLeave && (
        <ActionDialog
          trigger={<Button variant="outline">{t("waitingPage.leave")}</Button>}
          title={t("waitingPage.leaveTitle")}
          description={t("waitingPage.leaveBody")}
          confirmLabel={t("waitingPage.leave")}
          confirmVariant="destructive"
          onConfirm={() => waitingListAction({ entryId, action: "leave" })}
        />
      )}
    </div>
  );
}
