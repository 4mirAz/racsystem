"use client";

import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useInstantMenu } from "@/components/layout/use-instant-menu";
import type { Role } from "@/lib/constants";
import { isActivePath, navItemsFor } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const itemClass =
  "flex h-full flex-col items-center justify-center gap-1 px-1 text-xs font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset";

// Bottom nav mobile (bawah lg): 4 pautan utama + Lagi.
export function MobileNav({ role }: { role: Role }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const items = navItemsFor(role);
  const primaryItems = items.filter((item) => item.mobilePrimaryFor.includes(role));
  const moreItems = items.filter((item) => !item.mobilePrimaryFor.includes(role));
  const isMoreActive = moreItems.some((item) => isActivePath(pathname, item.href));
  const moreMenu = useInstantMenu();

  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {primaryItems.map((item) => {
          const isActive = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  itemClass,
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <DropdownMenu {...moreMenu.rootProps}>
            <DropdownMenuTrigger
              {...moreMenu.triggerProps}
              className={cn(
                itemClass,
                "w-full",
                isMoreActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Ellipsis className="size-5" aria-hidden />
              <span>{t("more")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" className="w-56">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const isActive = isActivePath(pathname, item.href);
                return (
                  <DropdownMenuItem
                    key={item.href}
                    render={<Link href={item.href} aria-current={isActive ? "page" : undefined} />}
                    className={cn("h-10", isActive && "font-semibold text-primary")}
                  >
                    <Icon aria-hidden />
                    {t(item.labelKey)}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      </ul>
    </nav>
  );
}
