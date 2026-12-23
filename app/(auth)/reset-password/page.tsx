import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { RECOVERY_COOKIE } from "@/lib/password-reset";
import { getCurrentUser } from "@/lib/session";

// FR1.9 (PRD v2.23): tetapkan kata laluan baharu. Hanya melalui pautan emel reset (/auth/confirm),
// bukan halaman tukar kata laluan biasa.
export default async function ResetPasswordPage() {
  const [user, cookieStore, t] = await Promise.all([getCurrentUser(), cookies(), getTranslations()]);
  const validSession = user !== null && cookieStore.get(RECOVERY_COOKIE)?.value === user.id;

  return (
    <AuthShell>
      <h1 className="text-3xl font-bold tracking-tight">{t("resetPassword.title")}</h1>

      {validSession ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{t("resetPassword.help", { email: user.email })}</p>
          <ResetPasswordForm />
        </>
      ) : (
        <>
          <Alert variant="destructive" className="mt-6" role="alert">
            <CircleAlert aria-hidden />
            <AlertTitle>{t("login.forgotLinkErrorTitle")}</AlertTitle>
            <AlertDescription>{t("resetPassword.errors.expired")}</AlertDescription>
          </Alert>
          <Link href="/forgot-password" className={buttonVariants({ className: "mt-6 w-full" })}>
            {t("resetPassword.requestNew")}
          </Link>
        </>
      )}
    </AuthShell>
  );
}
