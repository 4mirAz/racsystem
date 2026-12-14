import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { homePathFor } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";

// FR1.8 (PRD v2.19): daftar akaun sendiri dengan emel @rac.gov.my. Akaun terus aktif sebagai Staff.
export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(homePathFor(user.role));
  }
  const t = await getTranslations();

  return (
    <AuthShell>
      <h1 className="text-2xl font-semibold tracking-tight">{t("register.title")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("register.help")}</p>

      <RegisterForm />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("register.haveAccount")}{" "}
        <Link
          href="/login"
          className="rounded-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {t("register.loginLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
