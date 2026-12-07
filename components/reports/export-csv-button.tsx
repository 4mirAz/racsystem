"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { exportReportCSV } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import type { ReportPeriod } from "@/lib/report-period";
import type { ResourceRef } from "@/lib/types";

export function ExportCsvButton({
  period,
  resource,
}: {
  period: ReportPeriod;
  resource: ResourceRef | null;
}) {
  const t = useTranslations();
  const [isPending, startTransition] = useTransition();

  function download() {
    startTransition(async () => {
      const result = await exportReportCSV({ period, resource });
      if (!result.ok) {
        toast.error(t(result.errorKey));
        return;
      }
      const url = URL.createObjectURL(
        new Blob([result.data.content], { type: "text/csv;charset=utf-8" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = result.data.filename;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(t("reports.exportDone"));
    });
  }

  return (
    <Button onClick={download} disabled={isPending}>
      <Download aria-hidden />
      {t("reports.export")}
    </Button>
  );
}
