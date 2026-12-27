import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { CancelPanel, type CancelMode } from "@/components/bookings/cancel-panel";
import { SectionCard } from "@/components/bookings/section-card";
import { StatusBadge } from "@/components/bookings/status-badge";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DIRECT_CANCEL_THRESHOLD_MINUTES, isAdminRole, managedResourceType } from "@/lib/constants";
import { type BookingDetail, getBookingDetail, isActiveBooking, isEditableBooking } from "@/lib/data/bookings";
import { requireUser } from "@/lib/session";
import type { Profile } from "@/lib/types";

// FR3.5. Staff pemilik dan Admin sahaja; selain itu tiada akses.
export default async function BookingDetailPage({ params }: PageProps<"/bookings/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const booking = await getBookingDetail(user, id);
  if (!booking) return <NoAccess />;

  const t = await getTranslations();
  const format = await getFormatter();
  const now = new Date();
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const start = new Date(booking.startAt);
  const end = new Date(booking.endAt);
  const cancelMode = resolveCancelMode(booking, user, now);
  const canEdit = isEditableBooking(booking, user, now); // FR3.10 (PRD v2.24)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={booking.title}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              href={isAdminRole(user.role) ? "/admin/approvals" : "/bookings"}
              className={buttonVariants({ variant: "outline" })}
            >
              <ArrowLeft aria-hidden />
              {isAdminRole(user.role) ? t("nav.approvals") : t("bookingDetail.backToBookings")}
            </Link>
            {canEdit && (
              <Link href={`/bookings/${booking.id}/edit`} className={buttonVariants()}>
                <Pencil aria-hidden />
                {t("bookingEdit.button")}
              </Link>
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          {booking.sections.map((section) => (
            <SectionCard key={section.id} section={section} />
          ))}
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-mono text-[13px] font-semibold">{booking.reference}</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3 text-sm">
                <Detail label={t("bookingDetail.overallStatus")}>
                  <StatusBadge status={booking.status} />
                </Detail>
                <Detail label={t("bookingDetail.requester")}>
                  {booking.requesterName}
                  {(booking.requesterPosition || booking.requesterDepartment) && (
                    <span className="block text-xs text-muted-foreground">
                      {[booking.requesterPosition, booking.requesterDepartment].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  {booking.requesterPhone && (
                    <a href={`tel:${booking.requesterPhone.replace(/\s/g, "")}`} className="block text-xs tabular-nums hover:underline">
                      {booking.requesterPhone}
                    </a>
                  )}
                </Detail>
                <Detail label={t("bookingDetail.time")}>
                  {format.dateTime(start, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  <span className="block">
                    {format.dateTime(start, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} –{" "}
                    {format.dateTime(end, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
                  </span>
                </Detail>
                {booking.purpose && <Detail label={t("bookingDetail.purpose")}>{booking.purpose}</Detail>}
                {booking.refreshmentProvider && (
                  <Detail label={t("bookingDetail.refreshment")}>
                    {t(`refreshmentProviders.${booking.refreshmentProvider}`)}
                  </Detail>
                )}
                <Detail label={t("bookingDetail.submittedAt")}>{dateTime(booking.createdAt)}</Detail>
              </dl>
              {canEdit && <p className="mt-3 text-xs text-muted-foreground">{t("bookingEdit.editableHint")}</p>}
            </CardContent>
          </Card>

          {(cancelMode || booking.cancelledAt || booking.cancelRequestedAt) && (
            <Card>
              <CardHeader>
                <CardTitle>{t("bookingDetail.cancellation")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                {booking.status === "cancelled" && booking.cancelledAt && (
                  <p>{t("bookingDetail.cancelledOn", { date: dateTime(booking.cancelledAt) })}</p>
                )}
                {booking.status === "cancelled" && booking.cancelReason && (
                  <p>
                    <span className="text-muted-foreground">{t("bookingDetail.reason")}: </span>
                    {booking.cancelReason}
                  </p>
                )}
                {booking.status !== "cancelled" && booking.cancelRequestedAt && (
                  <p className="rounded-lg border border-warning/40 bg-warning/10 p-3">
                    {t("bookingDetail.cancelRequested", { date: dateTime(booking.cancelRequestedAt) })}
                    {booking.cancelRequestReason && (
                      <span className="mt-1 block text-muted-foreground">{booking.cancelRequestReason}</span>
                    )}
                  </p>
                )}
                {cancelMode && <CancelPanel reservationId={booking.id} mode={cancelMode} />}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// BR9 / FR3.6: hanya tempahan aktif yang belum tamat. Staff: lebih 24 jam batal terus, kurang 24 jam mohon.
// Admin boleh batal bila-bila masa. Staff yang sudah mohon tidak boleh mohon lagi.
function resolveCancelMode(booking: BookingDetail, user: Profile, now: Date): CancelMode | null {
  if (!isActiveBooking(booking.status) || new Date(booking.endAt) <= now) return null;
  // PRD v2.25: Admin Bilik untuk tempahan yang ada bilik, Admin IT untuk yang ada equipment
  if (isAdminRole(user.role)) {
    return booking.sections.some((section) => section.type === managedResourceType(user.role)) ? "admin" : null;
  }
  if (booking.requesterId !== user.id || booking.cancelRequestedAt) return null;
  const minutesToStart = (new Date(booking.startAt).getTime() - now.getTime()) / 60_000;
  return minutesToStart > DIRECT_CANCEL_THRESHOLD_MINUTES ? "direct" : "request";
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
