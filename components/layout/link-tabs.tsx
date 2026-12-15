"use client";

import { LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

// Tab yang menukar URL (boleh dikongsi dan butang Back berfungsi). Gaya ikut TabsList shadcn.
// Penanda aktif meluncur ke tab yang diklik serta-merta (Motion layoutId), sebelum halaman baharu tiba.
export function LinkTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { href: string; label: string; isActive: boolean; count?: number }[];
}) {
  const groupId = useId();
  const [clickedHref, setClickedHref] = useState<string | null>(null);
  const activeHref = clickedHref ?? tabs.find((tab) => tab.isActive)?.href;

  return (
    <nav aria-label={label} className="-mx-1 overflow-x-auto px-1">
      <LayoutGroup id={groupId}>
        <ul className="inline-flex min-w-max items-center gap-1 rounded-lg bg-muted p-1">
          {tabs.map((tab) => {
            const isActive = tab.href === activeHref;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={tab.isActive ? "page" : undefined}
                  onClick={() => setClickedHref(tab.href)}
                  className={cn(
                    "relative inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="active-tab"
                      aria-hidden
                      className="absolute inset-0 rounded-md bg-surface shadow-sm"
                      transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
                    />
                  )}
                  <span className="relative">{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="relative rounded-full bg-background px-1.5 text-xs tabular-nums">{tab.count}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </LayoutGroup>
    </nav>
  );
}
