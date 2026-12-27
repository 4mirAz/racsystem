import { ArrowLeft, ClipboardList, History } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { BookingsTable } from "@/components/bookings/bookings-table";
import { EmptyState } from "@/components/layout/empty-state";
import { LinkTabs } from "@/components/layout/link-tabs";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { PaginationLinks } from "@/components/layout/pagination-links";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserStatusAction } from "@/components/users/user-status-action";
import { UserStatusBadge } from "@/components/users/user-status-badge";
import { BOOKINGS_PAGE_SIZE } from "@/lib/data/bookings";
import { listSupabaseBookings } from "@/lib/data/bookings-supabase";
import { ACTIVITY_LIMIT, getUserDetail, listUserActivity, type UserActivityRow } from "@/lib/data/users";
import { requireUser } from "@/lib/session";

// Label aktiviti yang dikenali; tindakan lain dipapar sebagai "Aktiviti lain"
const KNOWN_ACTIONS = [
  "booking_created",
  "booking_submitted",
  "booking_cancelled",
  "cancel_requested",
  "section_approved",
  "section_rejected",
  "return_confirmed",
  "booking_conflict",
  "user_deactivated",
  "user_reactivated",
  "booking_updated",
  "maintenance_scheduled",
  "maintenance_ended",
] as const;
type KnownAction = (typeof KNOWN_ACTIONS)[number] | "other";

function actionKey(action: string): KnownAction {
  return KNOWN_ACTIONS.find((known) => known === action) ?? "other";
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// FR13.2 dan FR13.3 (PRD v2.20): maklumat akaun, nyahaktif / aktif semula, sejarah tempahan dan log aktiviti.
export default async function UserDetailPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  const user = await requireUser();
  // PRD v2.25: Urus Pengguna untuk Admin IT sahaja
  if (user.role !== "it_admin") return <NoAccess />;

  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const detail = await getUserDetail(id);
  if (!detail) notFound();

  const t = await getTranslations();
  const format = await getFormatter();
  const query = await searchParams;
  const tab = first(query.tab) === "activity" ? "activity" : "bookings";

  const bookings = await listSupabaseBookings(detail.id);
  const activity = tab === "activity" ? await listUserActivity(detail.id, bookings.map((row) => row.id)) : [];
  const pageCount = Math.max(1, Math.ceil(bookings.length / BOOKINGS_PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(first(query.page)) || 1), pageCount);

  const date = (value: string) =>
    format.dateTime(new Date(value), { day: "numeric", month: "short", year: "numeric" });
  const basePath = `/admin/users/${detail.id}`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/admin/users" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft aria-hidden />
          {t("users.backToUsers")}
        </Link>
      </div>

      <PageHeader
        title={detail.fullName}
        description={detail.email}
        actions={
          detail.id === user.id ? null : (
            <UserStatusAction userId={detail.id} name={detail.fullName} isActive={detail.isActive} />
          )
        }
      />

      <section aria-labelledby="account-title" className="rounded-xl border border-border bg-surface p-4">
        <h2 id="account-title" className="mb-3 font-semibold">
          {t("users.accountTitle")}
        </h2>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t("users.fieldStatus")}>
            <UserStatusBadge
              isActive={detail.isActive}
              label={detail.isActive ? t("users.statusActive") : t("users.statusInactive")}
            />
          </Field>
          <Field label={t("users.fieldRole")}>{t(`roles.${detail.role}`)}</Field>
          <Field label={t("users.fieldPosition")}>{detail.position ?? t("users.notSet")}</Field>
          <Field label={t("users.fieldDepartment")}>{detail.department ?? t("users.notSet")}</Field>
          <Field label={t("users.fieldPhone")}>{detail.phone ?? t("users.notSet")}</Field>
          <Field label={t("users.fieldJoined")}>{date(detail.createdAt)}</Field>
          {!detail.isActive && detail.deactivatedAt && (
            <Field label={t("users.fieldDeactivated")}>
              {t("users.deactivatedBy", {
                date: date(detail.deactivatedAt),
                name: detail.deactivatedByName ?? t("users.notSet"),
              })}
            </Field>
          )}
          {!detail.isActive && detail.deactivationReason && (
            <Field label={t("users.fieldReason")} wide>
              {detail.deactivationReason}
            </Field>
          )}
        </dl>
      </section>

      <LinkTabs
        label={t("users.historyTabs")}
        tabs={[
          { href: basePath, label: t("users.tabBookings"), isActive: tab === "bookings", count: bookings.length },
          { href: `${basePath}?tab=activity`, label: t("users.tabActivity"), isActive: tab === "activity" },
        ]}
      />

      {tab === "bookings" ? (
        bookings.length === 0 ? (
          <EmptyState icon={ClipboardList} title={t("myBookings.emptyTitle")} help={t("users.bookingsEmpty")} />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">{t("users.bookingsTotal", { count: bookings.length })}</p>
            <BookingsTable rows={bookings.slice((page - 1) * BOOKINGS_PAGE_SIZE, page * BOOKINGS_PAGE_SIZE)} />
            <PaginationLinks basePath={basePath} params={{}} page={page} pageCount={pageCount} />
          </>
        )
      ) : activity.length === 0 ? (
        <EmptyState icon={History} title={t("users.activityEmptyTitle")} help={t("users.activityEmpty")} />
      ) : (
        <ActivityTable rows={activity} />
      )}
    </div>
  );
}

async function ActivityTable({ rows }: { rows: UserActivityRow[] }) {
  const t = await getTranslations("users");
  const format = await getFormatter();

  return (
    <>
      {rows.length >= ACTIVITY_LIMIT && (
        <p className="text-sm text-muted-foreground">{t("activityLimit", { count: ACTIVITY_LIMIT })}</p>
      )}
      <div className="rounded-xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("colTime")}</TableHead>
              <TableHead>{t("colActivity")}</TableHead>
              <TableHead>{t("colBy")}</TableHead>
              <TableHead>{t("colBooking")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {format.dateTime(new Date(row.createdAt), {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hourCycle: "h23",
                  })}
                </TableCell>
                <TableCell className="max-w-80">
                  {t(`actions.${actionKey(row.action)}`)}
                  {row.reason && <span className="block text-xs text-muted-foreground">{row.reason}</span>}
                </TableCell>
                <TableCell>{row.actorName ?? "-"}</TableCell>
                <TableCell>
                  {row.reservationId && row.reference ? (
                    <Link
                      href={`/bookings/${row.reservationId}`}
                      className="font-mono text-[13px] font-semibold hover:underline"
                    >
                      {row.reference}
                    </Link>
                  ) : (
                    "-"
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "sm:col-span-2 lg:col-span-3" : undefined}>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
