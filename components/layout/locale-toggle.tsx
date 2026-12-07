"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { setLanguage } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { LOCALES, type Locale } from "@/lib/constants";
import { cn } from "@/lib/utils";

const LABEL_KEYS = { ms: "localeMs", en: "localeEn" } as const satisfies Record<Locale, string>;

// FR12.1: toggle BM / EN di header.
export function LocaleToggle() {
  const t = useTranslations("header");
  const currentLocale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function selectLocale(locale: Locale) {
    if (locale === currentLocale) return;
    startTransition(async () => {
      const result = await setLanguage(locale);
      if (result.ok) router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t("language")}
      className="flex items-center rounded-lg border border-border p-0.5"
    >
      {LOCALES.map((locale) => {
        const isActive = locale === currentLocale;
        return (
          <Button
            key={locale}
            variant={isActive ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={isActive}
            disabled={isPending}
            onClick={() => selectLocale(locale)}
            className={cn("pointer-coarse:h-10 pointer-coarse:px-3", isActive ? "font-semibold" : "text-muted-foreground")}
          >
            {t(LABEL_KEYS[locale])}
          </Button>
        );
      })}
    </div>
  );
}
