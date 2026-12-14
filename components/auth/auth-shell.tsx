import { CalendarCheck, DoorOpen, Projector } from "lucide-react";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";

import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Card, CardContent } from "@/components/ui/card";

// Rangka halaman /login dan /register: panel maklumat (desktop) dan kad borang
export async function AuthShell({ children }: { children: ReactNode }) {
  const t = await getTranslations();

  const highlights = [
    { icon: DoorOpen, text: t("login.pointRooms") },
    { icon: Projector, text: t("login.pointEquipment") },
    { icon: CalendarCheck, text: t("login.pointStatus") },
  ];

  return (
    <div className="grid min-h-full flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Panel maklumat: desktop sahaja */}
      <aside className="hidden flex-col border-r border-border bg-surface-muted lg:flex">
        <div className="h-1 bg-primary" aria-hidden />
        <div className="flex flex-1 flex-col justify-between p-10 xl:p-14">
          <BrandLogo height={56} alt={t("app.organization")} />

          <div className="max-w-md">
            <p className="text-3xl leading-tight font-semibold tracking-tight text-balance">{t("app.name")}</p>
            <p className="mt-3 text-base text-muted-foreground">{t("login.subtitle")}</p>
            <ul className="mt-10 flex flex-col divide-y divide-border border-y border-border">
              {highlights.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-4 py-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-primary">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="text-sm leading-snug">{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-muted-foreground">{t("app.organization")}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <div className="flex justify-end gap-2 p-4">
          <LocaleToggle />
          <ThemeToggle />
        </div>

        <main className="flex flex-1 items-center justify-center px-4 pb-10 sm:px-6 sm:pb-16">
          <div className="w-full max-w-md">
            {/* Jenama untuk mobile dan tablet */}
            <div className="mb-6 flex flex-col items-center gap-3 text-center lg:hidden">
              <BrandLogo height={52} alt={t("app.organization")} />
              <p className="font-semibold text-balance">{t("app.name")}</p>
            </div>

            <Card className="shadow-sm [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(8)]">
              <CardContent>{children}</CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
