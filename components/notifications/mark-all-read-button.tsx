"use client";

import { CheckCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { markNotifications } from "@/actions/notifications";
import { Button } from "@/components/ui/button";

export function MarkAllReadButton({ disabled }: { disabled: boolean }) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      disabled={disabled || isPending}
      onClick={() =>
        startTransition(async () => {
          const result = await markNotifications({ notificationId: null });
          if (result.ok) toast.success(t("common.saved"));
          else toast.error(t(result.errorKey));
        })
      }
    >
      <CheckCheck aria-hidden />
      {t("notificationsPage.markAllRead")}
    </Button>
  );
}
