"use client";

import { Check, LogIn, UserRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { signIn } from "@/actions/auth";
import { PasswordInput } from "@/components/auth/password-input";
import { SubmitButton } from "@/components/auth/submit-button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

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
            className="h-12 rounded-[10px] px-3.5 md:text-base"
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">{t("passwordLabel")}</Label>
            <Link
              href="/forgot-password"
              className="-my-2 inline-flex min-h-9 items-center rounded-sm text-sm font-medium pointer-coarse:-my-3 pointer-coarse:min-h-11 text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {t("forgotPassword")}
            </Link>
          </div>
          <PasswordInput
            id="password"
            name="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 rounded-[10px] px-3.5 md:text-base"
          />
        </div>
        <SubmitButton icon={<LogIn aria-hidden />} label={t("button")} pendingLabel={t("signingIn")} />
      </form>

      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo-accounts-title" className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <h2 id="demo-accounts-title" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {t("demoTitle")}
            </h2>
            <Separator className="flex-1" />
          </div>
          <p className="text-center text-sm text-muted-foreground">{t("demoHelp")}</p>
          <ul className="flex flex-col gap-2">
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
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 text-left transition-colors outline-none hover:border-primary hover:bg-primary-soft/40 focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary-soft"
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-full max-[379px]:hidden",
                        isSelected ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted-foreground",
                      )}
                    >
                      {isSelected ? <Check aria-hidden className="size-4" /> : <UserRound aria-hidden className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{account.email}</span>
                    <Badge
                      variant="secondary"
                      className={cn(account.role !== "staff" && "bg-primary-soft text-primary")}
                    >
                      {t(`demoRole.${account.role}`)}
                    </Badge>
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
