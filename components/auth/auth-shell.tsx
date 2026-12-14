import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";

// Rangka /login dan /register tanpa header. Desktop: satu kotak, kiri panel biru dengan tepi melengkung
// (bulatan besar, warna rata), kanan borang atas latar putih. Toggle BM/EN dan tema di bucu kanan kotak.
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations();

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-6 bg-primary-soft px-4 py-8 sm:px-6 lg:px-10 lg:py-12 dark:bg-background">
      <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-border bg-card shadow-lg lg:grid lg:min-h-[600px] lg:max-w-6xl lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        {/* Bentuk panel biru: desktop sahaja */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <span className="absolute -top-[35%] right-[44%] aspect-square h-[170%] rounded-full bg-primary dark:bg-primary-soft" />
          <span className="absolute -bottom-32 -left-20 size-80 rounded-full bg-white/10" />
          <span className="absolute right-[46%] bottom-10 size-44 rounded-full border-4 border-card bg-primary-hover shadow-lg dark:bg-primary-soft" />
          <span className="absolute -right-12 -bottom-12 size-32 rounded-full bg-primary-soft" />
        </div>

        <section className="relative hidden flex-col justify-between p-14 text-white lg:flex">
          <div>
            <BrandLogo
              height={48}
              alt={t("app.organization")}
              className="rounded-lg bg-white px-4 py-2.5 dark:px-4 dark:py-2.5"
            />
            <p className="mt-10 text-5xl font-bold tracking-tight uppercase">{t("login.welcome")}</p>
            <p className="mt-4 text-base font-semibold tracking-widest text-primary-soft uppercase dark:text-primary">
              {t("app.name")}
            </p>
            <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">{t("login.subtitle")}</p>
          </div>
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium">
            <span className="size-2 rounded-full bg-white" aria-hidden />
            {t("app.organization")}
          </p>
        </section>

        <div className="relative flex flex-col justify-center p-6 pt-16 sm:p-10 sm:pt-16 lg:p-14">
          <div className="absolute top-4 right-4 flex gap-1 sm:top-5 sm:right-5">
            <LocaleToggle />
            <ThemeToggle />
          </div>

          {/* Jenama untuk mobile dan tablet */}
          <div className="mb-8 flex flex-col items-center gap-3 text-center lg:hidden">
            <BrandLogo height={48} alt={t("app.organization")} />
            <p className="font-semibold text-balance">{t("app.name")}</p>
          </div>

          <div className="w-full lg:max-w-md">{children}</div>
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        {t("app.organization")} · {t("app.name")}
      </p>
    </main>
  );
}
