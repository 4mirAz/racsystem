import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Card, CardContent } from "@/components/ui/card";

// Rangka /login dan /register tanpa header. Desktop: satu kotak biru berisi panel alu-aluan (logo di tengah)
// dan kad borang di dalamnya. Toggle BM/EN dan tema dalam kad. Warna rata, tiada gradient.
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations();

  return (
    <main className="flex min-h-full flex-1 items-center justify-center bg-primary-soft px-4 py-8 sm:px-6 lg:px-10 lg:py-12 dark:bg-background">
      <div className="relative w-full max-w-md overflow-hidden lg:max-w-5xl lg:rounded-xl lg:bg-primary lg:p-10 lg:shadow-lg lg:dark:bg-primary-soft">
        {/* Bulatan hiasan dalam kotak biru */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <span className="absolute -bottom-40 -left-24 size-96 rounded-full bg-white/10" />
          <span className="absolute -top-28 left-[34%] size-72 rounded-full bg-white/5" />
        </div>

        <div className="relative grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-10">
          <section className="hidden flex-col items-center justify-center gap-8 px-6 text-center text-white lg:flex">
            <BrandLogo
              height={52}
              alt={t("app.organization")}
              className="rounded-lg bg-white px-4 py-2.5 dark:px-4 dark:py-2.5"
            />
            <div className="max-w-sm">
              <p className="text-4xl font-bold tracking-wide uppercase">{t("login.welcome")}</p>
              <p className="mt-3 text-lg font-semibold tracking-wide uppercase">{t("app.name")}</p>
              <p className="mt-4 text-base leading-relaxed text-white/85">{t("login.subtitle")}</p>
            </div>
          </section>

          <div className="flex flex-col justify-center">
            {/* Jenama untuk mobile dan tablet */}
            <div className="mb-6 flex flex-col items-center gap-3 text-center lg:hidden">
              <BrandLogo height={48} alt={t("app.organization")} />
              <p className="font-semibold text-balance">{t("app.name")}</p>
            </div>

            <Card className="relative shadow-lg [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(8)]">
              <div className="absolute top-4 right-4 flex gap-1 sm:top-6 sm:right-6">
                <LocaleToggle />
                <ThemeToggle />
              </div>
              <CardContent>{children}</CardContent>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
