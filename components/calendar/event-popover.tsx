"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";

import { joinWaitingList } from "@/actions/waiting-list";
import { StatusBadge } from "@/components/bookings/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Role } from "@/lib/constants";
import { newBookingHref } from "@/lib/calendar-view";
import { toLocalDate, toLocalMinutes } from "@/lib/datetime";
import type { CalendarEvent, ResourceRef } from "@/lib/types";

import { formatTimeRange } from "./format";
import { isAdminRole } from "@/lib/constants";

type EventPopoverBodyProps = {
  event: CalendarEvent;
  resource: ResourceRef;
  resourceLabel?: string | null; // nama bilik dalam paparan Semua bilik
  viewerRole: Role;
  resourceBookable: boolean;
  isPast: boolean;
};

// Isi popover bila blok diklik. Staff tidak pernah terima butiran tempahan orang lain (details = null).
export function EventPopoverBody({
  event,
  resource,
  resourceLabel = null,
  viewerRole,
  resourceBookable,
  isPast,
}: EventPopoverBodyProps) {
  const t = useTranslations();
  const format = useFormatter();
  const [isPending, startTransition] = useTransition();

  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  const slot = {
    date: toLocalDate(start),
    startMinutes: toLocalMinutes(start),
    endMinutes: toLocalMinutes(end),
  };
  const isOthersForStaff = viewerRole === "staff" && !event.isMine;
  // Tempoh penyelenggaraan bukan tempahan: tiada waiting list (FR8.6, PRD v2.26)
  const canActOnSlot = isOthersForStaff && resourceBookable && !isPast && !event.isMaintenance;

  function handleJoinWaitingList() {
    startTransition(async () => {
      const result = await joinWaitingList({ ...slot, resources: [resource] });
      if (result.ok) toast.success(t("waiting.joined"));
      else toast.error(t(result.errorKey));
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        {event.isMine && (
          <span className="text-xs font-medium text-primary dark:text-foreground">
            {t("calendar.myBooking")}
          </span>
        )}
        <p className="font-semibold">
          {event.isMaintenance ? t("calendar.maintenance") : (event.details?.title ?? t("calendar.reserved"))}
        </p>
        {event.isMaintenance ? (
          <p className="text-sm text-muted-foreground">{t("calendar.maintenanceHint")}</p>
        ) : (
          <StatusBadge status={event.status} className="w-fit" />
        )}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {resourceLabel && (
          <>
            <dt className="text-muted-foreground">{t("calendar.room")}</dt>
            <dd>{resourceLabel}</dd>
          </>
        )}
        <dt className="text-muted-foreground">{t("calendar.time")}</dt>
        <dd>{formatTimeRange(format, start, end)}</dd>
        {event.quantity !== null && (
          <>
            <dt className="text-muted-foreground">{t("calendar.quantity")}</dt>
            <dd>{t("calendar.units", { count: event.quantity })}</dd>
          </>
        )}
        {event.details && (
          <>
            <dt className="text-muted-foreground">{t("calendar.reference")}</dt>
            <dd className="font-mono text-[13px] font-semibold">{event.details.reference}</dd>
          </>
        )}
        {event.details && isAdminRole(viewerRole) && (
          <>
            <dt className="text-muted-foreground">{t("calendar.requester")}</dt>
            <dd>
              {event.details.requesterName}
              {event.details.department && (
                <span className="block text-xs text-muted-foreground">{event.details.department}</span>
              )}
            </dd>
          </>
        )}
      </dl>

      {event.reservationId && (
        <Link
          href={`/bookings/${event.reservationId}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {t("calendar.viewDetails")}
        </Link>
      )}

      {canActOnSlot && (
        <div className="flex flex-col gap-2">
          {/* FR6.5: untuk equipment, blok tidak bermakna penuh */}
          {resource.type === "equipment" && (
            <Link href={newBookingHref({ ...slot, resource })} className={buttonVariants({ size: "sm" })}>
              {t("calendar.bookThisSlot")}
            </Link>
          )}
          <Button
            variant={resource.type === "equipment" ? "outline" : "default"}
            size="sm"
            disabled={isPending}
            onClick={handleJoinWaitingList}
          >
            {t("waiting.join")}
          </Button>
        </div>
      )}
    </div>
  );
}
