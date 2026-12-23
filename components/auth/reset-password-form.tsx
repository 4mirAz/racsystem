"use client";

import { CircleAlert, KeyRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { updatePassword, type ResetPasswordState } from "@/actions/password-reset";
import { PasswordInput } from "@/components/auth/password-input";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH } from "@/lib/validations";

const INITIAL_STATE: ResetPasswordState = { formError: null, fieldErrors: {} };

type FieldName = keyof ResetPasswordState["fieldErrors"];

// FR1.9 (PRD v2.23): tetapkan kata laluan baharu selepas buka pautan emel reset
export function ResetPasswordForm() {
  const t = useTranslations("resetPassword");
  const [state, formAction] = useActionState(updatePassword, INITIAL_STATE);
  const errorFor = (field: FieldName) => {
    const key = state.fieldErrors[field];
    return key ? t(`errors.${key}`, { min: PASSWORD_MIN_LENGTH }) : undefined;
  };

  const fields: { name: FieldName; label: string; hint?: string }[] = [
    { name: "password", label: t("password"), hint: t("passwordHint", { min: PASSWORD_MIN_LENGTH }) },
    { name: "confirmPassword", label: t("confirmPassword") },
  ];

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
      {state.formError && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>{t("errorTitle")}</AlertTitle>
          <AlertDescription>
            {t(`errors.${state.formError}`, { min: PASSWORD_MIN_LENGTH })}{" "}
            {state.formError === "expired" && (
              <Link href="/forgot-password" className="font-medium underline underline-offset-4">
                {t("requestNew")}
              </Link>
            )}
          </AlertDescription>
        </Alert>
      )}

      {fields.map(({ name, label, hint }) => {
        const id = `reset-${name}`;
        const error = errorFor(name);
        const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
        return (
          <div key={name} className="flex flex-col gap-2">
            <Label htmlFor={id}>{label}</Label>
            <PasswordInput
              id={id}
              name={name}
              autoComplete="new-password"
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={describedBy}
              className="h-11 md:text-base"
            />
            {hint && !error && (
              <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                {hint}
              </p>
            )}
            {error && (
              <p id={`${id}-error`} className="text-sm text-danger">
                {error}
              </p>
            )}
          </div>
        );
      })}

      <SubmitButton icon={<KeyRound aria-hidden />} label={t("submit")} pendingLabel={t("saving")} />
    </form>
  );
}
