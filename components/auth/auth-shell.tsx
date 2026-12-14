import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Card, CardContent } from "@/components/ui/card";

// Rangka /login dan /register: panel biru dengan teks alu-aluan di kiri (desktop),
// kad borang di kanan yang menjulur keluar dari panel. Bulatan warna rata, tiada gradient.
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo height={40} alt={t("app.organization")} />
          <span className="hidden h-8 w-px bg-border sm:block" aria-hidden />
          <span className="hidden text-sm leading-tight font-semibold sm:block">{t("app.name")}</span>
        </div>
        <div className="flex shrink-0 gap-2">
          <LocaleToggle />
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6 lg:px-10 lg:pb-16">
        <div className="relative w-full max-w-md lg:max-w-5xl">
          {/* Panel biru: desktop sahaja, lebih pendek dari kad supaya kad menjulur atas dan bawah */}
          <div
            className="absolute inset-x-0 inset-y-10 hidden overflow-hidden rounded-xl bg-primary shadow-lg lg:block dark:bg-primary-soft"
            aria-hidden
          >
            <span className="absolute -top-24 left-[30%] size-80 rounded-full bg-white/5" />
            <span className="absolute -bottom-40 -left-16 size-96 rounded-full bg-white/10" />
            <span className="absolute -right-20 -bottom-24 size-72 rounded-full bg-white/5" />
          </div>

          <div className="relative grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:px-14">
            <section className="hidden max-w-md py-20 text-white lg:block">
              <p className="text-4xl font-bold tracking-wide uppercase">{t("login.welcome")}</p>
              <p className="mt-4 text-lg font-semibold tracking-wide uppercase">{t("app.name")}</p>
              <p className="mt-4 text-base leading-relaxed text-white/85">{t("login.subtitle")}</p>
            </section>

            <div>
              <p className="mb-6 text-center font-semibold text-balance sm:hidden">{t("app.name")}</p>
              <Card className="shadow-lg [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(8)]">
                <CardContent>{children}</CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
