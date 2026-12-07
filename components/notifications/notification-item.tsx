"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { markNotifications } from "@/actions/notifications";
import type { NotificationRow } from "@/lib/data/notifications";
import { cn } from "@/lib/utils";

// FR7.3: klik = tanda dibaca, kemudian buka halaman berkaitan
export function NotificationItem({ row, timeLabel }: { row: NotificationRow; timeLabel: string }) {
  const t = useTranslations("notificationsPage");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function open() {
    startTransition(async () => {
      if (!row.isRead) await markNotifications({ notificationId: row.id });
      router.push(row.href);
    });
  }

  return (
    <button
      type="button"
      onClick={open}
      disabled={isPending}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        !row.isRead && "bg-primary-soft",
      )}
    >
      <span
        className={cn("mt-2 size-2 shrink-0 rounded-full", row.isRead ? "bg-transparent" : "bg-primary")}
        aria-hidden
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("text-sm", !row.isRead && "font-semibold")}>
          {!row.isRead && <span className="sr-only">{t("unread")}: </span>}
          {row.title}
        </span>
        <span className="text-sm text-muted-foreground">{row.message}</span>
        <span className="text-xs text-muted-foreground">{timeLabel}</span>
      </span>
    </button>
  );
}
