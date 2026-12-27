"use client";

import { CircleAlert, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useActionState, type ComponentProps } from "react";

import { signUp, type RegisterField, type RegisterState } from "@/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH } from "@/lib/validations";

const INITIAL_STATE: RegisterState = {
  formError: null,
  fieldErrors: {},
  values: { fullName: "", email: "", department: "", position: "", phone: "" },
};

type FieldProps = {
  name: RegisterField;
  label: string;
  hint?: string;
  error?: string;
} & Omit<ComponentProps<typeof Input>, "name" | "id">;

// Satu medan borang: label, input, petunjuk dan ralat di bawah medan (diumumkan oleh pembaca skrin)
function Field({ name, label, hint, error, ...inputProps }: FieldProps) {
  const id = `register-${name}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        className="h-11 md:text-base"
        {...inputProps}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

// FR1.8 (PRD v2.19): borang daftar. Semakan sebenar dibuat di server (actions/auth.ts signUp).
export function RegisterForm() {
  const t = useTranslations("register");
  const [state, formAction] = useActionState(signUp, INITIAL_STATE);
  const errorFor = (field: RegisterField) => {
    const key = state.fieldErrors[field];
    return key ? t(`errors.${key}`, { min: PASSWORD_MIN_LENGTH }) : undefined;
  };

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4" noValidate>
      {state.formError && (
        <Alert variant="destructive" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>{t("errorTitle")}</AlertTitle>
          <AlertDescription>{t(`errors.${state.formError}`, { min: PASSWORD_MIN_LENGTH })}</AlertDescription>
        </Alert>
      )}

      <Field
        name="fullName"
        label={t("fullName")}
        autoComplete="name"
        required
        defaultValue={state.values.fullName}
        error={errorFor("fullName")}
      />
      <Field
        name="email"
        type="email"
        label={t("email")}
        placeholder={t("emailPlaceholder")}
        hint={t("emailHint")}
        autoComplete="email"
        required
        defaultValue={state.values.email}
        error={errorFor("email")}
      />
      <Field
        name="position"
        label={t("position")}
        autoComplete="organization-title"
        required
        defaultValue={state.values.position}
        error={errorFor("position")}
      />
      <Field
        name="department"
        label={t("department")}
        hint={t("optional")}
        autoComplete="organization"
        defaultValue={state.values.department}
        error={errorFor("department")}
      />
      <Field
        name="phone"
        type="tel"
        label={t("phone")}
        hint={t("phoneHint")}
        autoComplete="tel"
        required
        maxLength={20}
        defaultValue={state.values.phone}
        error={errorFor("phone")}
      />
      <Field
        name="password"
        type="password"
        label={t("password")}
        hint={t("passwordHint", { min: PASSWORD_MIN_LENGTH })}
        autoComplete="new-password"
        required
        error={errorFor("password")}
      />
      <Field
        name="confirmPassword"
        type="password"
        label={t("confirmPassword")}
        autoComplete="new-password"
        required
        error={errorFor("confirmPassword")}
      />

      <SubmitButton icon={<UserPlus aria-hidden />} label={t("button")} pendingLabel={t("submitting")} />
    </form>
  );
}
