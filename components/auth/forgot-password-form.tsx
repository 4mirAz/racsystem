"use client";

import { CircleAlert, MailCheck, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { requestPasswordReset, type ForgotPasswordState } from "@/actions/password-reset";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: ForgotPasswordState = { status: "idle", email: "" };

// FR1.9 (PRD v2.23): minta pautan reset. Semakan sebenar di server (actions/password-reset.ts).
export function ForgotPasswordForm() {
  const t = useTranslations("login");
  const [state, formAction] = useActionState(requestPasswordReset, INITIAL_STATE);
  const invalid = state.status === "invalid";

  if (state.status === "sent") {
    return (
      <Alert className="mt-6" role="status">
        <MailCheck aria-hidden />
        <AlertTitle>{t("forgotSentTitle")}</AlertTitle>
        <AlertDescription>{t("forgotSent", { email: state.email })}</AlertDescription>
      </Alert>
    );
  }

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
      {state.status === "unavailable" && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>{t("forgotUnavailableTitle")}</AlertTitle>
          <AlertDescription>{t("forgotUnavailable")}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="forgot-email">{t("emailLabel")}</Label>
        <Input
          id="forgot-email"
          name="email"
          type="email"
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={invalid ? "forgot-email-error" : undefined}
          className="h-11 md:text-base"
        />
        {invalid && (
          <p id="forgot-email-error" className="text-sm text-danger">
            {t("forgotInvalid")}
          </p>
        )}
      </div>

      <SubmitButton icon={<Send aria-hidden />} label={t("forgotSubmit")} pendingLabel={t("forgotSending")} />
    </form>
  );
}
