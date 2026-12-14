"use client";

import { useTranslations } from "next-intl";
import { useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Input kata laluan dengan butang Tunjuk / Sembunyi. UI sahaja: nilai tidak disimpan atau dihantar ke mana-mana.
export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, "type">) {
  const t = useTranslations("login");
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-24", className)} />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-pressed={visible}
        aria-label={visible ? t("hidePasswordLabel") : t("showPasswordLabel")}
        aria-controls={props.id}
        className="absolute inset-y-1 right-1 rounded-md px-3 text-xs font-semibold tracking-wide text-primary uppercase outline-none hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {visible ? t("hidePassword") : t("showPassword")}
      </button>
    </div>
  );
}
