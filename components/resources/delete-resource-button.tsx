"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { deactivateResource } from "@/actions/resources";
import { ActionDialog } from "@/components/layout/action-dialog";
import { Button } from "@/components/ui/button";
import type { ResourceType } from "@/lib/types";

// FR8.3: padam = soft delete (status inactive) supaya sejarah tempahan kekal
export function DeleteResourceButton({ type, id, name }: { type: ResourceType; id: string; name: string }) {
  const t = useTranslations("manageResources");
  return (
    <ActionDialog
      trigger={
        <Button variant="ghost" size="sm" className="text-danger hover:text-danger">
          <Trash2 aria-hidden />
          {t("delete")}
        </Button>
      }
      title={t("deleteTitle", { name })}
      description={t("deleteBody")}
      confirmLabel={t("delete")}
      confirmVariant="destructive"
      onConfirm={() => deactivateResource({ type, id })}
    />
  );
}
