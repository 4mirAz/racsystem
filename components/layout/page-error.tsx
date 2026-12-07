"use client";

import { CircleAlert, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";

import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";

// Ralat tidak dilog di pelayar (AGENTS.md Section 6). Kod rujukan sepadan dengan log server.
export function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations();
  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <EmptyState
      icon={CircleAlert}
      title={t("errors.pageErrorTitle")}
      help={digest ? `${t("errors.pageErrorHelp")} ${t("errors.errorReference", { digest })}` : t("errors.pageErrorHelp")}
      action={
        <Button onClick={retry}>
          <RotateCw aria-hidden />
          {t("common.retry")}
        </Button>
      }
    />
  );
}
