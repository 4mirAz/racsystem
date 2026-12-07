import { CalendarCheck, CircleAlert, DoorOpen, LogIn, Projector } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { signIn } from "@/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { homePathFor } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";

// FR1.1 (PRD v2.17): emel dan kata laluan. Tiada pautan daftar. Lupa kata laluan: halaman arahan sahaja.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) {
    redirect(homePathFor(user.role));
  }

  const { error } = await searchParams;
  const t = await getTranslations();

  const highlights = [
    { icon: DoorOpen, text: t("login.pointRooms") },
    { icon: Projector, text: t("login.pointEquipment") },
    { icon: CalendarCheck, text: t("login.pointStatus") },
  ];

  return (
    <div className="grid min-h-full flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Panel maklumat: desktop sahaja */}
      <aside className="hidden flex-col justify-between border-r border-border bg-surface-muted p-10 lg:flex">
        <BrandLogo height={56} alt={t("app.organization")} />
        <div className="max-w-md">
          <p className="text-2xl leading-tight font-semibold">{t("app.name")}</p>
          <p className="mt-2 text-muted-foreground">{t("login.subtitle")}</p>
          <ul className="mt-8 flex flex-col gap-4">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-primary">
                  <Icon aria-hidden className="size-4" />
                </span>
                <span className="pt-2 text-sm">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">{t("app.organization")}</p>
      </aside>

      <div className="flex flex-col">
        <div className="flex justify-end gap-2 p-4">
          <LocaleToggle />
          <ThemeToggle />
        </div>

        <main className="flex flex-1 items-center justify-center px-4 pb-16">
          <div className="w-full max-w-sm">
            {/* Jenama untuk mobile dan tablet */}
            <div className="mb-8 flex flex-col items-center gap-3 text-center lg:hidden">
              <BrandLogo height={56} alt={t("app.organization")} />
              <p className="font-semibold">{t("app.name")}</p>
            </div>

            <h1 className="text-2xl font-semibold">{t("login.title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("login.help")}</p>

            {/* FR1.3: emel bukan @rac.gov.my ditolak oleh signIn */}
            {error === "domain" && (
              <Alert variant="destructive" className="mt-6">
                <CircleAlert aria-hidden />
                <AlertTitle>{t("login.errorDomainTitle")}</AlertTitle>
                <AlertDescription>{t("login.errorDomain")}</AlertDescription>
              </Alert>
            )}
            {error === "credentials" && (
              <Alert variant="destructive" className="mt-6">
                <CircleAlert aria-hidden />
                <AlertTitle>{t("login.errorCredentialsTitle")}</AlertTitle>
                <AlertDescription>{t("login.errorCredentials")}</AlertDescription>
              </Alert>
            )}
            {error === "signin" && (
              <Alert variant="destructive" className="mt-6">
                <CircleAlert aria-hidden />
                <AlertTitle>{t("login.errorSigninTitle")}</AlertTitle>
                <AlertDescription>{t("login.errorSignin")}</AlertDescription>
              </Alert>
            )}

            <form action={signIn} className="mt-6 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">{t("login.emailLabel")}</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder={t("login.emailPlaceholder")}
                  className="h-11"
                />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password">{t("login.passwordLabel")}</Label>
                  <Link
                    href="/forgot-password"
                    className="rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {t("login.forgotPassword")}
                  </Link>
                </div>
                <Input id="password" name="password" type="password" required autoComplete="current-password" className="h-11" />
              </div>
              <SubmitButton icon={<LogIn aria-hidden />} label={t("login.button")} pendingLabel={t("login.signingIn")} />
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
