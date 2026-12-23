import { ArrowLeft, CircleAlert } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";

// FR1.9 (PRD v2.23): lupa kata laluan. Pengguna isi emel @rac.gov.my dan terima pautan reset melalui emel.
export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const { error } = await searchParams;
  const t = await getTranslations();

  return (
    <AuthShell>
      <h1 className="text-3xl font-bold tracking-tight">{t("login.forgotTitle")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("login.forgotHelp")}</p>

      {error === "link" && (
        <Alert variant="destructive" className="mt-6" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>{t("login.forgotLinkErrorTitle")}</AlertTitle>
          <AlertDescription>{t("login.forgotLinkError")}</AlertDescription>
        </Alert>
      )}

      <ForgotPasswordForm />

      <Link href="/login" className={buttonVariants({ variant: "outline", className: "mt-6 w-full" })}>
        <ArrowLeft aria-hidden />
        {t("login.backToLogin")}
      </Link>
    </AuthShell>
  );
}
