import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ARCHITECTURE Section 12: pagination. Parameter lain dalam URL dikekalkan.
export function PaginationLinks({
  basePath,
  params,
  page,
  pageCount,
}: {
  basePath: string;
  params: Record<string, string>;
  page: number;
  pageCount: number;
}) {
  const t = useTranslations("common");
  if (pageCount <= 1) return null;

  const hrefFor = (target: number) => {
    const search = new URLSearchParams({ ...params, page: String(target) });
    return `${basePath}?${search.toString()}`;
  };
  const linkClass = buttonVariants({ variant: "outline", size: "icon" });

  return (
    <nav className="flex items-center justify-end gap-2" aria-label={t("pageOf", { page, total: pageCount })}>
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={linkClass} aria-label={t("previousPage")}>
          <ChevronLeft aria-hidden />
        </Link>
      ) : (
        <span className={cn(linkClass, "pointer-events-none opacity-50")} aria-hidden>
          <ChevronLeft />
        </span>
      )}
      <span className="text-sm text-muted-foreground tabular-nums">{t("pageOf", { page, total: pageCount })}</span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={linkClass} aria-label={t("nextPage")}>
          <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span className={cn(linkClass, "pointer-events-none opacity-50")} aria-hidden>
          <ChevronRight />
        </span>
      )}
    </nav>
  );
}
