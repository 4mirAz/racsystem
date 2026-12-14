"use client";

import { RotateCcw, UserX } from "lucide-react";
import { useTranslations } from "next-intl";

import { setUserActive } from "@/actions/users";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";

// FR13.2: nyahaktif perlukan sebab (butang sahkan dilumpuhkan selagi kosong); aktif semula sahkan sahaja.
export function UserStatusAction({ userId, name, isActive }: { userId: string; name: string; isActive: boolean }) {
  const t = useTranslations("users");

  if (isActive) {
    return (
      <ActionDialog
        trigger={
          <Button variant="outline" className="text-danger hover:text-danger">
            <UserX aria-hidden />
            {t("deactivate")}
          </Button>
        }
        title={t("deactivateTitle", { name })}
        description={t("deactivateBody")}
        confirmLabel={t("deactivate")}
        confirmVariant="destructive"
        reason={{ label: t("reasonLabel"), help: t("reasonHelp"), required: true }}
        onConfirm={(reason) => setUserActive({ userId, active: false, reason })}
      />
    );
  }

  return (
    <ActionDialog
      trigger={
        <Button variant="outline">
          <RotateCcw aria-hidden />
          {t("reactivate")}
        </Button>
      }
      title={t("reactivateTitle", { name })}
      description={t("reactivateBody")}
      confirmLabel={t("reactivate")}
      onConfirm={() => setUserActive({ userId, active: true })}
    />
  );
}
