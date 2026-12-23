import { CircleAlert, CircleCheck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { listDemoAccounts } from "@/lib/demo-accounts";
import { homePathFor } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";

const ERROR_KEYS = {
  domain: { title: "login.errorDomainTitle", body: "login.errorDomain" },
  credentials: { title: "login.errorCredentialsTitle", body: "login.errorCredentials" },
  signin: { title: "login.errorSigninTitle", body: "login.errorSignin" },
  inactive: { title: "login.errorInactiveTitle", body: "login.errorInactive" },
} as const;

function isErrorKey(value: unknown): value is keyof typeof ERROR_KEYS {
  return typeof value === "string" && value in ERROR_KEYS;
}

// FR1.1 (PRD v2.19): emel dan kata laluan, dengan pautan ke /register (FR1.8). Lupa kata laluan: reset melalui emel (FR1.9, v2.23).
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) {
    redirect(homePathFor(user.role));
  }

  const { error, reset } = await searchParams;
  const t = await getTranslations();
  // FR1.3: emel bukan @rac.gov.my ditolak oleh signIn dan dipapar di sini
  const errorKeys = isErrorKey(error) ? ERROR_KEYS[error] : null;

  return (
    <AuthShell>
      <h1 className="text-3xl font-bold tracking-tight">{t("login.title")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("login.help")}</p>

      {reset === "success" && !errorKeys && (
        <Alert className="mt-6" role="status">
          <CircleCheck aria-hidden />
          <AlertTitle>{t("login.resetSuccessTitle")}</AlertTitle>
          <AlertDescription>{t("login.resetSuccess")}</AlertDescription>
        </Alert>
      )}

      {errorKeys && (
        <Alert variant="destructive" className="mt-6" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>{t(errorKeys.title)}</AlertTitle>
          <AlertDescription>{t(errorKeys.body)}</AlertDescription>
        </Alert>
      )}

      <LoginForm demoAccounts={listDemoAccounts()} />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("login.noAccount")}{" "}
        <Link
          href="/register"
          className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("login.registerLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
