import {
  CircleAlert,
  ClipboardCheck,
  type LucideIcon,
  PackageCheck,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import {
  ConfirmCancellationButton,
  ConfirmReturnButton,
} from "@/components/approvals/admin-actions";
import { SectionDecision } from "@/components/approvals/section-decision";
import { SectionCard } from "@/components/bookings/section-card";
import { EmptyState } from "@/components/layout/empty-state";
import { LinkTabs } from "@/components/layout/link-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  listCancellationRequests,
  listPendingApprovals,
  listReturnGroups,
  type ReturnGroup,
} from "@/lib/data/approvals";
import type { BookingDetail } from "@/lib/data/bookings";
import { cn } from "@/lib/utils";
import { requireUser } from "@/lib/session";
import { NoAccess } from "@/components/layout/no-access";
import { isAdminRole, managedResourceType } from "@/lib/constants";

const KINDS = ["cancellation", "approval", "return"] as const;
type Kind = (typeof KINDS)[number];

type ActionItem =
  | {
      kind: "approval";
      key: string;
      booking: BookingDetail;
      priority: number;
      sortAt: string;
    }
  | {
      kind: "cancellation";
      key: string;
      booking: BookingDetail;
      priority: number;
      sortAt: string;
    }
  | {
      kind: "return";
      key: string;
      booking: BookingDetail;
      group: ReturnGroup;
      priority: number;
      sortAt: string;
    };

const KIND_ICONS: Record<Kind, LucideIcon> = {
  approval: ClipboardCheck,
  cancellation: Undo2,
  return: PackageCheck,
};

// Paling mendesak dahulu: permohonan batal (< 24 jam, BR9), pulangan lewat, kelulusan (FIFO), pulangan dalam tempoh
const PRIORITY = {
  cancellation: 0,
  lateReturn: 1,
  approval: 2,
  return: 3,
} as const;

// UC09 (PRD v2.10): satu senarai Perlu Tindakan untuk FR9.1, FR9.2, FR9.3. Admin sahaja (app/(admin)/layout.tsx).
export default async function ApprovalsPage({
  searchParams,
}: PageProps<"/admin/approvals">) {
  // Semakan Admin di halaman juga: layout dan page dirender berasingan, jadi data
  // halaman tidak boleh dimuat untuk Staff walaupun layout papar Tiada akses (FR1.6, FR10.4).
  const user = await requireUser();
  if (!isAdminRole(user.role)) return <NoAccess />;
  const t = await getTranslations();
  const params = await searchParams;
  const typeParam = Array.isArray(params.type) ? params.type[0] : params.type;
  const filter: Kind | null = KINDS.find((kind) => kind === typeParam) ?? null;
  const now = new Date();

  // PRD v2.25: Admin Bilik nampak bahagian bilik, Admin IT nampak bahagian equipment dan pemulangan
  const managedType = managedResourceType(user.role);
  const hasManagedSection = (booking: BookingDetail) =>
    booking.sections.some((section) => section.type === managedType);
  const [allPending, allCancellations, allReturns] = await Promise.all([
    listPendingApprovals(),
    listCancellationRequests(),
    listReturnGroups(now),
  ]);
  const pending = allPending.filter((booking) =>
    booking.sections.some(
      (section) => section.type === managedType && section.status === "pending",
    ),
  );
  const cancellations = allCancellations.filter(hasManagedSection);
  const returns = user.role === "it_admin" ? allReturns : [];

  const allItems: ActionItem[] = [
    ...cancellations.map((booking) => ({
      kind: "cancellation" as const,
      key: `cancel-${booking.id}`,
      booking,
      priority: PRIORITY.cancellation,
      sortAt: booking.startAt,
    })),
    ...pending.map((booking) => ({
      kind: "approval" as const,
      key: `approval-${booking.id}`,
      booking,
      priority: PRIORITY.approval,
      sortAt: booking.createdAt,
    })),
    ...returns.map((group) => ({
      kind: "return" as const,
      key: `return-${group.booking.id}`,
      booking: group.booking,
      group,
      priority: group.isLate ? PRIORITY.lateReturn : PRIORITY.return,
      sortAt: group.dueAt,
    })),
  ].sort((a, b) => a.priority - b.priority || a.sortAt.localeCompare(b.sortAt));
  const items = filter
    ? allItems.filter((item) => item.kind === filter)
    : allItems;
  const countOf = (kind: Kind) =>
    allItems.filter((item) => item.kind === kind).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("nav.approvals")}
        description={t("approvals.description")}
      />
      <LinkTabs
        label={t("approvals.filterLabel")}
        tabs={[
          {
            href: "/admin/approvals",
            label: t("common.all"),
            isActive: filter === null,
            count: allItems.length,
          },
          ...(["approval", "cancellation", "return"] as const)
            .filter((kind) => kind !== "return" || user.role === "it_admin")
            .map((kind) => ({
            href: `/admin/approvals?type=${kind}`,
            label: t(`approvals.kinds.${kind}`),
            isActive: filter === kind,
            count: countOf(kind),
          })),
        ]}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title={
            filter ? t(`approvals.empty.${filter}`) : t("approvals.empty.all")
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.key} data-reveal>
              <ActionCard item={item}>
                {item.kind === "approval" && managedType && (
                  <ApprovalBody booking={item.booking} managedType={managedType} />
                )}
                {item.kind === "cancellation" && (
                  <CancellationBody booking={item.booking} />
                )}
                {item.kind === "return" && <ReturnBody group={item.group} />}
              </ActionCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Kepala sama untuk semua jenis: label jenis, rujukan, tajuk, peminta dan masa (DESIGN_SYSTEM Section 9)
async function ActionCard({
  item,
  children,
}: {
  item: ActionItem;
  children: ReactNode;
}) {
  const t = await getTranslations();
  const format = await getFormatter();
  const { booking } = item;
  const start = new Date(booking.startAt);
  const end = new Date(booking.endAt);
  const Icon = KIND_ICONS[item.kind];
  const isLateReturn = item.kind === "return" && item.group.isLate;

  return (
    <Card
      className={cn(
        item.kind === "cancellation" || isLateReturn
          ? "ring-warning/40"
          : undefined,
      )}
    >
      <CardHeader className="gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1 text-foreground">
            <Icon aria-hidden />
            {t(`approvals.kinds.${item.kind}`)}
          </Badge>
          {isLateReturn && (
            <Badge
              variant="outline"
              className="border-warning/40 bg-warning/15 text-foreground"
            >
              <CircleAlert aria-hidden />
              {t("approvals.late")}
            </Badge>
          )}
          <span className="font-mono text-[13px] font-semibold">
            {booking.reference}
          </span>
        </div>
        <Link
          href={`/bookings/${booking.id}`}
          className="w-fit font-semibold hover:underline"
        >
          {booking.title}
        </Link>
        <p className="text-sm text-muted-foreground">
          {booking.requesterName}
          {booking.requesterDepartment && ` · ${booking.requesterDepartment}`}
          {booking.requesterPhone && ` · ${booking.requesterPhone}`}
          {" · "}
          {format.dateTime(start, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
          ,{" "}
          {format.dateTime(start, {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })}{" "}
          –{" "}
          {format.dateTime(end, {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })}
        </p>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

async function ApprovalBody({
  booking,
  managedType,
}: {
  booking: BookingDetail;
  managedType: "room" | "equipment";
}) {
  const t = await getTranslations();
  return (
    <div className="flex flex-col gap-3">
      {(booking.purpose || booking.refreshmentProvider) && (
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          {booking.purpose && (
            <>
              <dt className="text-muted-foreground">
                {t("bookingDetail.purpose")}
              </dt>
              <dd>{booking.purpose}</dd>
            </>
          )}
          {booking.refreshmentProvider && (
            <>
              <dt className="text-muted-foreground">
                {t("bookingDetail.refreshment")}
              </dt>
              <dd>
                {t(`refreshmentProviders.${booking.refreshmentProvider}`)}
              </dd>
            </>
          )}
        </dl>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {booking.sections.map((section) => (
          <SectionCard
            key={section.id}
            section={section}
            actions={
              section.status === "pending" && section.type === managedType ? (
                <SectionDecision
                  sectionId={section.id}
                  sectionLabel={
                    section.type === "room"
                      ? t("bookingDetail.sectionRoom")
                      : t("bookingDetail.sectionEquipment")
                  }
                />
              ) : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}

// FR9.2 / BR9: Staff mohon batal kurang 24 jam sebelum mula, Admin sahkan
async function CancellationBody({ booking }: { booking: BookingDetail }) {
  const t = await getTranslations("approvals");
  const format = await getFormatter();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1 text-sm">
        <p>
          <span className="text-muted-foreground">{t("requestReason")}: </span>
          {booking.cancelRequestReason}
        </p>
        <p className="text-xs text-muted-foreground">
          {booking.cancelRequestedAt &&
            `${t("requestedAt", {
              date: format.dateTime(new Date(booking.cancelRequestedAt), {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23",
              }),
            })}. `}
          {t("cancelHelp")}
        </p>
      </div>
      <ConfirmCancellationButton
        reservationId={booking.id}
        reference={booking.reference}
      />
    </div>
  );
}

// FR9.3: hanya Admin boleh Confirm Return, satu item pada satu masa
async function ReturnBody({ group }: { group: ReturnGroup }) {
  const t = await getTranslations("approvals");
  const format = await getFormatter();

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        {t("returnDue", {
          date: format.dateTime(new Date(group.dueAt), {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          }),
        })}
      </p>
      <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {group.items.map((item) => (
          <li
            key={item.itemId}
            className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
          >
            <span>
              {item.equipmentName}
              <span className="text-muted-foreground tabular-nums">
                {" "}
                × {item.quantity}
              </span>
            </span>
            <ConfirmReturnButton itemId={item.itemId} />
          </li>
        ))}
      </ul>
    </div>
  );
}
