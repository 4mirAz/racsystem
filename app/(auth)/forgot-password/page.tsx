import { ArrowLeft, KeyRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { BrandLogo } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonVariants } from "@/components/ui/button";

// FR1.1 (PRD v2.17): arahan sahaja. Tiada emel reset dan tiada reset kata laluan sendiri.
// Pentadbir sistem set semula kata laluan di Supabase Dashboard.
export default async function ForgotPasswordPage() {
  const t = await getTranslations();
  const steps = [t("login.forgotStep1"), t("login.forgotStep2"), t("login.forgotStep3"), t("login.forgotStep4")];

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="flex justify-end gap-2 p-4">
        <LocaleToggle />
        <ThemeToggle />
      </div>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">
          <BrandLogo height={48} alt={t("app.organization")} className="mb-8" />

          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-primary">
              <KeyRound aria-hidden className="size-5" />
            </span>
            <h1 className="text-2xl font-semibold">{t("login.forgotTitle")}</h1>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{t("login.forgotHelp")}</p>

          <section className="mt-6 rounded-lg border border-border bg-surface p-5">
            <h2 className="text-sm font-semibold">{t("login.forgotStepsTitle")}</h2>
            <ol className="mt-3 flex flex-col gap-3">
              {steps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <Link href="/login" className={buttonVariants({ variant: "outline", className: "mt-6 w-full" })}>
            <ArrowLeft aria-hidden />
            {t("login.backToLogin")}
          </Link>
        </div>
      </main>
    </div>
  );
}
