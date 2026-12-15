import { Hourglass } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { StatusBadge } from "@/components/bookings/status-badge";
import { EmptyState } from "@/components/layout/empty-state";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Countdown } from "@/components/waiting-list/countdown";
import { WaitingEntryActions } from "@/components/waiting-list/waiting-entry-actions";
import { newBookingHref } from "@/lib/calendar-view";
import { listMyWaitingList } from "@/lib/data/waiting-list";
import { toLocalDate, toLocalMinutes } from "@/lib/datetime";
import { requireUser } from "@/lib/session";

// FR5.6. Staff sahaja. Senarai sendiri dengan kedudukan giliran dan baki masa untuk notified.
export default async function WaitingListPage() {
  const user = await requireUser();
  if (user.role !== "staff") return <NoAccess />;

  const t = await getTranslations();
  const format = await getFormatter();
  const now = new Date();
  const entries = await listMyWaitingList(user, now);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("nav.waitingList")} description={t("waitingPage.description")} />

      {entries.length === 0 ? (
        <EmptyState icon={Hourglass} title={t("waitingPage.emptyTitle")} help={t("waitingPage.emptyHelp")} />
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((entry) => {
            const start = new Date(entry.startAt);
            const end = new Date(entry.endAt);
            const isQueued = entry.status === "waiting" || entry.status === "notified";
            return (
              <li key={entry.id} data-reveal>
                <Card size="sm" className={entry.status === "notified" ? "ring-2 ring-warning/60" : undefined}>
                  <CardContent className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{entry.resourceLabel}</span>
                        {entry.resourceType === "equipment" && (
                          <span className="text-sm text-muted-foreground">{t("calendar.units", { count: entry.quantity })}</span>
                        )}
                        <StatusBadge status={entry.status} />
                      </div>
                      <p className="text-sm">
                        <span className="text-muted-foreground">{t("waitingPage.slot")}: </span>
                        {format.dateTime(start, { weekday: "short", day: "numeric", month: "short" })},{" "}
                        {format.dateTime(start, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} –{" "}
                        {format.dateTime(end, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        {entry.position !== null && (
                          <span className="text-sm font-medium">{t("waitingPage.position", { position: entry.position })}</span>
                        )}
                        {entry.expiresAt && <Countdown expiresAt={entry.expiresAt} nowIso={now.toISOString()} />}
                      </div>
                    </div>
                    {isQueued && (
                      <WaitingEntryActions
                        entryId={entry.id}
                        canClaim={entry.status === "notified"}
                        canLeave
                        bookingHref={newBookingHref({
                          date: toLocalDate(start),
                          startMinutes: toLocalMinutes(start),
                          endMinutes: toLocalMinutes(end),
                          resource: { type: entry.resourceType, id: entry.resourceId },
                          title: entry.title ?? undefined,
                          quantity: entry.quantity,
                        })}
                      />
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
