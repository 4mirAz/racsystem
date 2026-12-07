import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";

// DESIGN_SYSTEM Section 13: mesej tiada akses + butang Kembali ke Calendar.
export function NoAccess() {
  const t = useTranslations("errors");

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <ShieldAlert className="size-10 text-muted-foreground" aria-hidden />
      <div>
        <h1 className="text-xl font-semibold">{t("noAccessTitle")}</h1>
        <p className="mt-1 text-muted-foreground">{t("noAccess")}</p>
      </div>
      <Link href="/calendar" className={buttonVariants()}>
        {t("backToCalendar")}
      </Link>
    </div>
  );
}
