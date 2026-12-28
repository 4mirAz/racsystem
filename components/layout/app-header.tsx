import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { BrandLogo, BrandName } from "@/components/layout/brand";
import { LocaleToggle } from "@/components/layout/locale-toggle";
import { MobileMenuButton } from "@/components/layout/mobile-drawer";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import { homePathFor } from "@/lib/navigation";
import type { Profile } from "@/lib/types";

type AppHeaderProps = {
  user: Profile;
  unreadCount: number;
};

// DESIGN_SYSTEM Section 4: tinggi 64px, sticky, garis bawah. Desktop (Seksyen 18): logo dan menu pengguna
// berada dalam sidebar, jadi header tunjuk tarikh hari ini dan kawalan sahaja.
export function AppHeader({ user, unreadCount }: AppHeaderProps) {
  const t = useTranslations("header");
  const format = useFormatter();
  const today = format.dateTime(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border bg-surface/85 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-3 px-4 md:px-6">
        <p className="hidden text-sm font-medium text-muted-foreground lg:block">{today}</p>
        <div className="flex min-w-0 items-center gap-1 lg:hidden">
          <MobileMenuButton />
          <Link
            href={homePathFor(user.role)}
            aria-label={t("home")}
            className="flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <BrandLogo height={32} />
            <span className="hidden h-6 w-px bg-border sm:block" aria-hidden />
            <BrandName className="hidden min-w-0 sm:block" />
          </Link>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <LocaleToggle />
          <ThemeToggle savedTheme={user.theme} />
          <NotificationBell unreadCount={unreadCount} />
          <div className="lg:hidden">
            <UserMenu fullName={user.full_name} role={user.role} />
          </div>
        </div>
      </div>
    </header>
  );
}
