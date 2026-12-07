import { Bell } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// FR7.3: loceng header dengan bilangan belum dibaca. Fasa 4 tambah Realtime.
export function NotificationBell({ unreadCount }: { unreadCount: number }) {
  const t = useTranslations("header");

  return (
    <Link
      href="/notifications"
      aria-label={t("notifications", { count: unreadCount })}
      className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative")}
    >
      <Bell aria-hidden />
      {unreadCount > 0 && (
        <span
          aria-hidden
          className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-white dark:text-background"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
