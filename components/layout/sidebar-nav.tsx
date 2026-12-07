"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { type Role, SIDEBAR_COOKIE } from "@/lib/constants";
import { isActivePath, type NavItem, navItemsFor } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

type SidebarNavProps = { role: Role; defaultCollapsed: boolean };

// Navigasi desktop (lg ke atas). DESIGN_SYSTEM Section 4: aktif = primary-soft + teks primary + penunjuk kiri.
// Boleh dikecilkan kepada ikon sahaja; pilihan disimpan dalam cookie supaya SSR render lebar yang sama.
export function SidebarNav({ role, defaultCollapsed }: SidebarNavProps) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const items = navItemsFor(role);
  const mainItems = items.filter((item) => item.section === "main");
  const accountItems = items.filter((item) => item.section === "account");

  function toggle() {
    const next = !isCollapsed;
    setIsCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
  }

  const ToggleIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = isCollapsed ? t("expand") : t("collapse");

  return (
    <aside
      data-collapsed={isCollapsed || undefined}
      className={cn(
        "sticky top-16 hidden h-[calc(100dvh-4rem)] shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex",
        isCollapsed ? "w-16" : "w-60",
      )}
    >
      <nav
        aria-label={t("label")}
        className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto"
      >
        <div className="flex-1 p-3">
          <NavGroup
            items={mainItems}
            pathname={pathname}
            isCollapsed={isCollapsed}
          />
        </div>
        <div className="border-t border-border p-3">
          <NavGroup
            items={accountItems}
            pathname={pathname}
            isCollapsed={isCollapsed}
          />
        </div>
      </nav>
      <div className="px-3 pb-3">
        <Button
          type="button"
          variant="ghost"
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? toggleLabel : undefined}
          title={isCollapsed ? toggleLabel : undefined}
          onClick={toggle}
          className={cn(
            "h-10 w-full text-muted-foreground",
            isCollapsed ? "justify-center px-0" : "justify-start gap-3 px-3",
          )}
        >
          <ToggleIcon className="size-4 shrink-0" aria-hidden />
          {!isCollapsed && toggleLabel}
        </Button>
      </div>
    </aside>
  );
}

function NavGroup({
  items,
  pathname,
  isCollapsed,
}: {
  items: NavItem[];
  pathname: string;
  isCollapsed: boolean;
}) {
  const t = useTranslations("nav");

  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const isActive = isActivePath(pathname, item.href);
        const Icon = item.icon;
        const label = t(item.labelKey);
        const link = (
          <Link
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            aria-label={isCollapsed ? label : undefined}
            className={cn(
              "relative flex h-10 items-center gap-3 rounded-lg text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
              isCollapsed ? "justify-center px-0" : "px-3",
              isActive
                ? "bg-primary-soft text-primary before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-primary dark:text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {!isCollapsed && label}
          </Link>
        );
        return (
          <li key={item.href}>
            {isCollapsed ? (
              <Tooltip>
                <TooltipTrigger render={link} />
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ) : (
              link
            )}
          </li>
        );
      })}
    </ul>
  );
}
