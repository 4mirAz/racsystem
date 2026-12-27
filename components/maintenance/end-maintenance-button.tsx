"use client";

import { CircleStop, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { endMaintenance } from "@/actions/maintenance";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";

// FR8.6 (PRD v2.26): batal jadual yang belum bermula, atau tamatkan awal tempoh yang sedang berjalan
export function EndMaintenanceButton({
  maintenanceId,
  label,
  isRunning,
}: {
  maintenanceId: string;
  label: string;
  isRunning: boolean;
}) {
  const t = useTranslations("maintenance");
  const action = isRunning ? t("endNow") : t("cancelSchedule");
  return (
    <ActionDialog
      trigger={
        <Button variant="ghost" size="sm" className={isRunning ? undefined : "text-danger hover:text-danger"}>
          {isRunning ? <CircleStop aria-hidden /> : <X aria-hidden />}
          {action}
        </Button>
      }
      title={isRunning ? t("endNowTitle", { name: label }) : t("cancelScheduleTitle", { name: label })}
      description={isRunning ? t("endNowBody") : t("cancelScheduleBody")}
      confirmLabel={action}
      confirmVariant={isRunning ? "default" : "destructive"}
      onConfirm={() => endMaintenance({ maintenanceId })}
    />
  );
}
