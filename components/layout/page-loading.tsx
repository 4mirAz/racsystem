import { useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/skeleton";

// Rangka ikut susun atur halaman sebenar (tajuk, penapis, jadual) supaya tiada anjakan bila data tiba
export function PageLoading() {
  const t = useTranslations("common");

  return (
    <div className="flex flex-col gap-4" role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-10 w-full max-w-md" />
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
