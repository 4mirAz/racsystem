import { CalendarCheck, CircleAlert, DoorOpen, Projector } from "lucide-react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { LoginForm } from "@/components/auth/login-form";
import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { listDemoAccounts } from "@/lib/demo-accounts";
import { homePathFor } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";

const ERROR_KEYS = {
  domain: { title: "login.errorDomainTitle", body: "login.errorDomain" },
  credentials: { title: "login.errorCredentialsTitle", body: "login.errorCredentials" },
  signin: { title: "login.errorSigninTitle", body: "login.errorSignin" },
} as const;

function isErrorKey(value: unknown): value is keyof typeof ERROR_KEYS {
  return typeof value === "string" && value in ERROR_KEYS;
}

// FR1.1 (PRD v2.17): emel dan kata laluan. Tiada pautan daftar. Lupa kata laluan: halaman arahan sahaja.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) {
    redirect(homePathFor(user.role));
  }

  const { error } = await searchParams;
  const t = await getTranslations();
  // FR1.3: emel bukan @rac.gov.my ditolak oleh signIn dan dipapar di sini
  const errorKeys = isErrorKey(error) ? ERROR_KEYS[error] : null;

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
              <CardContent>
                <h1 className="text-2xl font-semibold tracking-tight">{t("login.title")}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{t("login.help")}</p>

                {errorKeys && (
                  <Alert variant="destructive" className="mt-6" role="alert">
                    <CircleAlert aria-hidden />
                    <AlertTitle>{t(errorKeys.title)}</AlertTitle>
                    <AlertDescription>{t(errorKeys.body)}</AlertDescription>
                  </Alert>
                )}

                <LoginForm demoAccounts={listDemoAccounts()} />
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
