"use client";

import { LogIn, UserRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { signIn } from "@/actions/auth";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Role } from "@/lib/constants";

export type DemoAccountOption = { role: Role; email: string; password: string };

// FR1.1: emel dan kata laluan. PRD v2.18: senarai akaun demo (jika ada) isi borang bila diklik.
export function LoginForm({ demoAccounts }: { demoAccounts: DemoAccountOption[] }) {
  const t = useTranslations("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="mt-6 flex flex-col gap-6">
      <form action={signIn} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("emailLabel")}</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="username"
            placeholder={t("emailPlaceholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11"
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">{t("passwordLabel")}</Label>
            <Link
              href="/forgot-password"
              className="rounded-sm text-sm font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {t("forgotPassword")}
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-11"
          />
        </div>
        <SubmitButton icon={<LogIn aria-hidden />} label={t("button")} pendingLabel={t("signingIn")} />
      </form>

      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo-accounts-title" className="rounded-lg border border-border bg-surface-muted p-4">
          <h2 id="demo-accounts-title" className="text-sm font-semibold">
            {t("demoTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("demoHelp")}</p>
          <ul className="mt-3 flex flex-col gap-2">
            {demoAccounts.map((account) => {
              const isSelected = email === account.email;
              return (
                <li key={account.email}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(account.password);
                    }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-left outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary"
                  >
                    <UserRound aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{t(`demoRole.${account.role}`)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{account.email}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
