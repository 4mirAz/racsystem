import { Bell } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { PaginationLinks } from "@/components/layout/pagination-links";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read-button";
import { NotificationList } from "@/components/notifications/notification-list";
import type { Locale } from "@/lib/constants";
import { countUnreadNotifications, listNotifications } from "@/lib/data/notifications";
import { requireUser } from "@/lib/session";

// FR7.3 / FR7.4. Dalam sistem sahaja, tiada emel (PRD Section 7).
export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const user = await requireUser();
  const t = await getTranslations();
  const locale: Locale = (await getLocale()) === "en" ? "en" : "ms";
  const params = await searchParams;
  const pageParam = Array.isArray(params.page) ? params.page[0] : params.page;

  const [result, unread] = await Promise.all([
    listNotifications(user, locale, { page: Number(pageParam) || 1 }),
    countUnreadNotifications(user),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("nav.notifications")} actions={<MarkAllReadButton disabled={unread === 0} />} />
      {result.rows.length === 0 ? (
        <EmptyState icon={Bell} title={t("notificationsPage.emptyTitle")} help={t("notificationsPage.emptyHelp")} />
      ) : (
        <>
          <NotificationList rows={result.rows} />
          <PaginationLinks basePath="/notifications" params={{}} page={result.page} pageCount={result.pageCount} />
        </>
      )}
    </div>
  );
}
