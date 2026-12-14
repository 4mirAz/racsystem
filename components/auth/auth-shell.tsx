import Image from "next/image";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Card, CardContent } from "@/components/ui/card";

// Bentuk gambar bilik pada panel kiri (koordinat 0..1, ikut saiz kotak)
const BLOB_PATH =
  "M0.08,0.22 C0.17,0.05 0.42,0 0.62,0.04 C0.85,0.08 1,0.22 0.98,0.47 C0.96,0.72 0.85,0.93 0.6,0.97 C0.36,1.01 0.11,0.93 0.03,0.7 C-0.02,0.52 0.02,0.35 0.08,0.22 Z";

// Rangka /login dan /register: tetingkap atas latar primary, gelombang warna rata (tiada gradient),
// gambar bilik dan tajuk di kiri (desktop), kad borang di kanan.
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations();

  return (
    <div className="flex min-h-full flex-1 bg-primary lg:items-center lg:justify-center lg:p-8 xl:p-12 dark:bg-primary-soft">
      <div className="relative flex w-full flex-col overflow-hidden bg-background lg:min-h-[640px] lg:max-w-6xl lg:rounded-xl lg:shadow-lg">
        <Waves />

        <header className="relative z-10 flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10 lg:py-6">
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

        <div className="relative z-10 grid flex-1 grid-cols-[minmax(0,1fr)] gap-10 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:px-10 lg:pb-14">
          {/* Panel kiri: desktop sahaja */}
          <section className="hidden flex-col gap-8 lg:flex">
            <div className="relative w-full max-w-lg">
              <span className="absolute -top-2 left-[58%] z-10 size-6 rounded-full bg-primary" aria-hidden />
              <span className="absolute bottom-6 -left-3 z-10 size-4 rounded-full bg-primary-soft" aria-hidden />
              <div className="relative aspect-[4/3] w-full" style={{ clipPath: "url(#auth-blob)" }}>
                <Image
                  src="/resources/rooms/bm-01.jpg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 512px, 1px"
                  className="object-cover"
                />
              </div>
            </div>

            <div className="max-w-lg">
              <p className="text-3xl leading-tight tracking-tight text-balance xl:text-4xl">
                {t("login.heroTitle")} <span className="font-bold text-primary">{t("login.heroEmphasis")}</span>
              </p>
              <p className="mt-3 text-base text-muted-foreground">{t("login.subtitle")}</p>
            </div>
          </section>

          <main className="flex items-center justify-center lg:justify-end">
            <div className="w-full max-w-md">
              <p className="mb-6 text-center font-semibold text-balance sm:hidden">{t("app.name")}</p>
              <Card className="shadow-sm [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(8)]">
                <CardContent>{children}</CardContent>
              </Card>
            </div>
          </main>
        </div>
      </div>

      <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
        <clipPath id="auth-blob" clipPathUnits="objectBoundingBox">
          <path d={BLOB_PATH} />
        </clipPath>
      </svg>
    </div>
  );
}

// Gelombang warna rata: atas (lebar penuh) dan bawah kanan. Desktop sahaja.
function Waves() {
  return (
    <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
      <svg className="absolute inset-x-0 top-0 h-44 w-full" viewBox="0 0 1440 320" preserveAspectRatio="none">
        <path className="fill-primary-soft" d="M0,0 H1440 V70 C1220,170 1000,80 780,130 C560,180 360,300 0,250 Z" />
        <path className="fill-primary/15" d="M0,0 H1440 V20 C1180,110 960,30 720,80 C480,130 300,190 0,150 Z" />
      </svg>
      <svg className="absolute right-0 bottom-0 h-48 w-[55%]" viewBox="0 0 800 200" preserveAspectRatio="none">
        <path className="fill-primary-soft" d="M0,200 C180,190 260,110 420,100 C580,90 680,30 800,0 V200 Z" />
        <path
          className="fill-primary/80 dark:fill-primary/30"
          d="M220,200 C380,190 470,145 610,132 C705,123 760,95 800,72 V200 Z"
        />
      </svg>
    </div>
  );
}
