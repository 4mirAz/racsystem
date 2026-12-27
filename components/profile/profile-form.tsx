"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";

import { setLanguage, updateProfile } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOCALES, THEMES, type Locale, type Theme } from "@/lib/constants";
import type { Profile } from "@/lib/types";
import { profileUpdateSchema } from "@/lib/validations";

const LANGUAGE_LABELS = { ms: "languageMs", en: "languageEn" } as const satisfies Record<Locale, string>;
const THEME_LABELS = { light: "themeLight", dark: "themeDark" } as const satisfies Record<Theme, string>;

// UC02. Emel dan peranan baca sahaja (FR2.1, PRD: peranan ditetapkan dalam database).
export function ProfileForm({ profile, currentLocale }: { profile: Profile; currentLocale: Locale }) {
  const t = useTranslations();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [isPending, startTransition] = useTransition();
  const [showErrors, setShowErrors] = useState(false);

  const [fullName, setFullName] = useState(profile.full_name);
  const [department, setDepartment] = useState(profile.department ?? "");
  const [position, setPosition] = useState(profile.position ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const language = currentLocale;
  const theme: Theme = resolvedTheme === "dark" ? "dark" : "light";
  // Tema hanya diketahui di pelayar; elak beza render server dan klien
  const isMounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const parsed = profileUpdateSchema.safeParse({ fullName, department, position, phone, language, theme });
  const invalid = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])));

  // FR12.2 / FR12.4: pilihan paparan berkuat kuasa serta-merta
  function changeLanguage(locale: Locale) {
    if (locale === currentLocale) return;
    startTransition(async () => {
      const result = await setLanguage(locale);
      if (result.ok) router.refresh();
    });
  }

  function save() {
    if (!parsed.success) {
      setShowErrors(true);
      return;
    }
    startTransition(async () => {
      const result = await updateProfile(parsed.data);
      if (!result.ok) {
        toast.error(t(result.errorKey));
        return;
      }
      toast.success(t("profile.saved"));
      // Nama dalam header dibaca semula dari server
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>{t("profile.account")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <Field id="profile-name" label={t("profile.fullName")} error={showErrors && invalid.has("fullName") ? t("profile.errors.nameMin") : null}>
              <Input id="profile-name" value={fullName} maxLength={100} aria-required className="h-10" onChange={(event) => setFullName(event.target.value)} />
            </Field>
            <Field id="profile-email" label={t("profile.email")} hint={t("profile.emailHint")}>
              <Input id="profile-email" value={profile.email} readOnly className="h-10 bg-muted" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="profile-position"
                label={t("profile.position")}
                error={showErrors && invalid.has("position") ? t("profile.errors.positionRequired") : null}
              >
                <Input id="profile-position" value={position} maxLength={100} aria-required className="h-10" onChange={(event) => setPosition(event.target.value)} />
              </Field>
              <Field id="profile-department" label={t("profile.department")}>
                <Input id="profile-department" value={department} maxLength={100} className="h-10" onChange={(event) => setDepartment(event.target.value)} />
              </Field>
              <Field
                id="profile-phone"
                label={t("profile.phone")}
                hint={t("profile.phoneHint")}
                error={showErrors && invalid.has("phone") ? t("profile.errors.phoneInvalid") : null}
              >
                <Input id="profile-phone" type="tel" value={phone} maxLength={20} aria-required className="h-10" onChange={(event) => setPhone(event.target.value)} />
              </Field>
            </div>
            <Field id="profile-role" label={t("profile.role")} hint={t("profile.roleHint")}>
              <Input id="profile-role" value={t(`roles.${profile.role}`)} readOnly className="h-10 bg-muted" />
            </Field>
            <div>
              <Button type="submit" disabled={isPending}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardHeader>
          <CardTitle>{t("profile.preferences")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Choice
            label={t("profile.language")}
            options={LOCALES.map((value) => ({ value, label: t(`profile.${LANGUAGE_LABELS[value]}`) }))}
            selected={language}
            disabled={isPending}
            onSelect={changeLanguage}
          />
          <Choice
            label={t("profile.theme")}
            options={THEMES.map((value) => ({ value, label: t(`profile.${THEME_LABELS[value]}`) }))}
            selected={isMounted ? theme : null}
            onSelect={(value) => setTheme(value)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function subscribeNoop() {
  return () => {};
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-[13px]">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Choice<T extends string>({
  label,
  options,
  selected,
  disabled,
  onSelect,
}: {
  label: string;
  options: { value: T; label: string }[];
  selected: T | null;
  disabled?: boolean;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] font-medium">{label}</p>
      <div role="group" aria-label={label} className="grid grid-cols-2 gap-1 rounded-lg border border-border p-1">
        {options.map((option) => {
          const isActive = option.value === selected;
          return (
            <Button
              key={option.value}
              type="button"
              variant={isActive ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={isActive}
              disabled={disabled}
              onClick={() => onSelect(option.value)}
              className={isActive ? "font-semibold" : "text-muted-foreground"}
            >
              {option.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
