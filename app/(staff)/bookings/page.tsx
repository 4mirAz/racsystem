import { ClipboardList, Plus } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { BookingsFilterForm } from "@/components/bookings/bookings-filter-form";
import { BookingsTable } from "@/components/bookings/bookings-table";
import { EmptyState } from "@/components/layout/empty-state";
import { LinkTabs } from "@/components/layout/link-tabs";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { PaginationLinks } from "@/components/layout/pagination-links";
import { buttonVariants } from "@/components/ui/button";
import { BOOKING_STATUSES, type BookingStatus } from "@/lib/constants";
import { listMyBookings } from "@/lib/data/bookings";
import { isLocalDate } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import type { ResourceType } from "@/lib/types";

// FR3.4. Staff sahaja (ARCHITECTURE Section 5). Tapisan dalam URL supaya boleh dikongsi.
export default async function MyBookingsPage({ searchParams }: PageProps<"/bookings">) {
  const user = await requireUser();
  if (user.role !== "staff") return <NoAccess />;

  const t = await getTranslations();
  const params = await searchParams;
  const status = parseStatus(first(params.status));
  const query = first(params.q) ?? "";
  const from = first(params.from);
  const to = first(params.to);
  const typeParam = first(params.type);
  const resourceType: ResourceType | null = typeParam === "room" || typeParam === "equipment" ? typeParam : null;

  const result = await listMyBookings(user, {
    status,
    query,
    from: isLocalDate(from) ? from : null,
    to: isLocalDate(to) ? to : null,
    resourceType,
    page: Number(first(params.page)) || 1,
  });

  // Parameter tapisan dikekalkan bila tukar tab atau halaman
  const filterParams: Record<string, string> = Object.fromEntries(
    Object.entries({ q: query, from: from ?? "", to: to ?? "", type: resourceType ?? "" }).filter(([, value]) => value),
  );
  const tabHref = (tabStatus: BookingStatus | null) => {
    const search = new URLSearchParams({ ...filterParams, ...(tabStatus ? { status: tabStatus } : {}) });
    const text = search.toString();
    return text ? `/bookings?${text}` : "/bookings";
  };
  const hasFilters = Object.keys(filterParams).length > 0 || status !== null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("nav.myBookings")}
        description={t("myBookings.description")}
        actions={
          <Link href="/bookings/new" className={buttonVariants()}>
            <Plus aria-hidden />
            {t("common.newBooking")}
          </Link>
        }
      />

      <LinkTabs
        label={t("myBookings.statusTabs")}
        tabs={[
          { href: tabHref(null), label: t("common.all"), isActive: status === null },
          ...BOOKING_STATUSES.map((tabStatus) => ({
            href: tabHref(tabStatus),
            label: t(`status.${tabStatus}`),
            isActive: status === tabStatus,
          })),
        ]}
      />

      <BookingsFilterForm
        status={status}
        query={query}
        from={isLocalDate(from) ? from : ""}
        to={isLocalDate(to) ? to : ""}
        resourceType={resourceType}
      />

      {result.rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t("myBookings.emptyTitle")}
          help={hasFilters ? t("myBookings.emptyFiltered") : t("myBookings.emptyHelp")}
          action={
            <Link href="/bookings/new" className={buttonVariants()}>
              {t("common.newBooking")}
            </Link>
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("myBookings.total", { count: result.total })}</p>
          <BookingsTable rows={result.rows} allowEdit={user.role === "staff"} />
          <PaginationLinks
            basePath="/bookings"
            params={{ ...filterParams, ...(status ? { status } : {}) }}
            page={result.page}
            pageCount={result.pageCount}
          />
        </>
      )}
    </div>
  );
}

function parseStatus(value: string | undefined): BookingStatus | null {
  return BOOKING_STATUSES.find((status) => status === value) ?? null;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
