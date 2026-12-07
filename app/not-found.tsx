import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("errors");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg items-center px-4">
      <div className="w-full">
        <h1 className="sr-only">{t("notFoundTitle")}</h1>
        <EmptyState
          icon={FileQuestion}
          title={t("notFoundTitle")}
          help={t("notFoundHelp")}
          action={
            <Link href="/" className={buttonVariants()}>
              {t("backHome")}
            </Link>
          }
        />
      </div>
    </main>
  );
}
