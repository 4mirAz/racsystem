"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

import { setThemePreference } from "@/actions/profile";
import { Button } from "@/components/ui/button";
import type { Theme } from "@/lib/constants";

// FR12.4. Ikon ditukar melalui class dark:, jadi tiada beza render server dan klien.
// FR12.3: pilihan disimpan dalam profil (savedTheme) dan dipakai semula selepas log masuk.
export function ThemeToggle({ savedTheme }: { savedTheme?: Theme }) {
  const t = useTranslations("header");
  const { resolvedTheme, setTheme } = useTheme();

  // Tema profil terakhir yang dipakai. next-themes cipta setTheme baharu setiap kali tema bertukar,
  // jadi effect berjalan semula selepas toggle; tanpa semakan ini ia memulangkan tema profil lama.
  const appliedThemeRef = useRef<Theme | undefined>(undefined);

  // Guna tema profil hanya bila nilainya berubah (log masuk, peranti baharu, atau simpan di Profil)
  useEffect(() => {
    if (savedTheme && appliedThemeRef.current !== savedTheme) {
      appliedThemeRef.current = savedTheme;
      setTheme(savedTheme);
    }
  }, [savedTheme, setTheme]);

  function toggle() {
    const next: Theme = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
    if (savedTheme) void setThemePreference(next);
  }

  return (
    <Button variant="ghost" size="icon" className="pointer-coarse:size-11" aria-label={t("toggleTheme")} title={t("toggleTheme")} onClick={toggle}>
      <Moon className="dark:hidden" aria-hidden />
      <Sun className="hidden dark:block" aria-hidden />
    </Button>
  );
}
