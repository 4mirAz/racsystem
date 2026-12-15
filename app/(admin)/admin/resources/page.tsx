import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { LinkTabs } from "@/components/layout/link-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { AvailabilityIndicator } from "@/components/resources/availability-indicator";
import { DeleteResourceButton } from "@/components/resources/delete-resource-button";
import { ResourceFormDialog } from "@/components/resources/resource-form-dialog";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { calendarHref, DEFAULT_CALENDAR_VIEW } from "@/lib/calendar-view";
import type { ResourceStatus } from "@/lib/constants";
import { listCatalog } from "@/lib/data/resources";
import { toLocalDate } from "@/lib/datetime";
import type { ResourceRef } from "@/lib/types";
import { cn } from "@/lib/utils";
import { requireUser } from "@/lib/session";
import { NoAccess } from "@/components/layout/no-access";

// UC08 + FR4.5 (PRD v2.6): Admin sahaja. Urus sumber dan lihat status semasa dalam satu halaman.
export default async function ManageResourcesPage({
  searchParams,
}: PageProps<"/admin/resources">) {
  // Semakan Admin di halaman juga: layout dan page dirender berasingan, jadi data
  // halaman tidak boleh dimuat untuk Staff walaupun layout papar Tiada akses (FR1.6, FR10.4).
  const user = await requireUser();
  if (user.role !== "admin") return <NoAccess />;
  const t = await getTranslations();
  const params = await searchParams;
  const tabParam = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const tab = tabParam === "equipment" ? "equipment" : "rooms";
  const now = new Date();
  const today = toLocalDate(now);
  const { rooms, equipments } = await listCatalog(now, {
    includeInactive: true,
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("nav.manageResources")}
        description={t("manageResources.description")}
        actions={
          tab === "rooms" ? (
            <ResourceFormDialog type="room" resource={null} />
          ) : (
            <ResourceFormDialog type="equipment" resource={null} />
          )
        }
      />
      <LinkTabs
        label={t("nav.manageResources")}
        tabs={[
          {
            href: "/admin/resources",
            label: t("calendar.rooms"),
            isActive: tab === "rooms",
            count: rooms.length,
          },
          {
            href: "/admin/resources?tab=equipment",
            label: t("calendar.equipment"),
            isActive: tab === "equipment",
            count: equipments.length,
          },
        ]}
      />

      <div className="rounded-xl border border-border bg-surface">
        {tab === "rooms" ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("manageResources.colCode")}</TableHead>
                <TableHead>{t("manageResources.colName")}</TableHead>
                <TableHead>{t("manageResources.colCapacity")}</TableHead>
                <TableHead>{t("manageResources.colFloor")}</TableHead>
                <TableHead>{t("manageResources.colFacilities")}</TableHead>
                <TableHead>{t("manageResources.colStatus")}</TableHead>
                <TableHead>{t("manageResources.colNow")}</TableHead>
                <TableHead className="text-right">
                  {t("manageResources.colActions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rooms.map((room) => (
                <TableRow
                  key={room.id}
                  data-reveal
                  className={cn(
                    room.status === "inactive" && "text-muted-foreground",
                  )}
                >
                  <TableCell className="font-mono text-[13px] font-semibold">
                    {room.code}
                  </TableCell>
                  <TableCell className="font-medium">{room.name}</TableCell>
                  <TableCell className="tabular-nums">
                    {room.capacity}
                  </TableCell>
                  <TableCell className="tabular-nums">{room.floor}</TableCell>
                  <TableCell className="max-w-56 truncate">
                    {room.facilities.join(", ")}
                  </TableCell>
                  <TableCell>
                    <ResourceStatusBadge
                      status={room.status}
                      label={t(`resourceStatus.${room.status}`)}
                    />
                  </TableCell>
                  <TableCell>
                    {room.status === "active" && (
                      <AvailabilityIndicator
                        tone={room.isBusyNow ? "busy" : "free"}
                        text={
                          room.isBusyNow
                            ? t("resourcesPage.busyNow")
                            : t("resourcesPage.freeNow")
                        }
                      />
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <CalendarLink
                      resource={{ type: "room", id: room.id }}
                      date={today}
                      label={t("manageResources.viewCalendar", {
                        name: room.name,
                      })}
                    />
                    <ResourceFormDialog type="room" resource={room} />
                    {room.status !== "inactive" && (
                      <DeleteResourceButton
                        type="room"
                        id={room.id}
                        name={room.name}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("manageResources.colName")}</TableHead>
                <TableHead>{t("manageResources.colUnits")}</TableHead>
                <TableHead>{t("manageResources.colSpecs")}</TableHead>
                <TableHead>{t("manageResources.colStatus")}</TableHead>
                <TableHead>{t("manageResources.colNow")}</TableHead>
                <TableHead className="text-right">
                  {t("manageResources.colActions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {equipments.map((item) => (
                <TableRow
                  key={item.id}
                  data-reveal
                  className={cn(
                    item.status === "inactive" && "text-muted-foreground",
                  )}
                >
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="tabular-nums">
                    {item.total_units}
                  </TableCell>
                  <TableCell className="max-w-64 truncate">
                    {item.specs}
                  </TableCell>
                  <TableCell>
                    <ResourceStatusBadge
                      status={item.status}
                      label={t(`resourceStatus.${item.status}`)}
                    />
                  </TableCell>
                  <TableCell>
                    {item.status === "active" && (
                      <div className="flex flex-col gap-0.5">
                        <AvailabilityIndicator
                          tone={item.availableNow > 0 ? "free" : "busy"}
                          text={t("resourcesPage.unitsNow", {
                            available: item.availableNow,
                            total: item.total_units,
                          })}
                        />
                        {item.overdueUnits > 0 && (
                          <span className="text-xs text-warning">
                            {t("resourcesPage.overdueUnits", {
                              count: item.overdueUnits,
                            })}
                          </span>
                        )}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <CalendarLink
                      resource={{ type: "equipment", id: item.id }}
                      date={today}
                      label={t("manageResources.viewCalendar", {
                        name: item.name,
                      })}
                    />
                    <ResourceFormDialog type="equipment" resource={item} />
                    {item.status !== "inactive" && (
                      <DeleteResourceButton
                        type="equipment"
                        id={item.id}
                        name={item.name}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

function CalendarLink({
  resource,
  date,
  label,
}: {
  resource: ResourceRef;
  date: string;
  label: string;
}) {
  return (
    <Link
      href={calendarHref(DEFAULT_CALENDAR_VIEW, date, resource)}
      aria-label={label}
      title={label}
      className={buttonVariants({ variant: "ghost", size: "icon" })}
    >
      <CalendarDays aria-hidden />
    </Link>
  );
}

// Active hijau; maintenance / damaged ambar (amaran); inactive kelabu
function ResourceStatusBadge({
  status,
  label,
}: {
  status: ResourceStatus;
  label: string;
}) {
  const tone =
    status === "active"
      ? "border-success/40 bg-success/10 text-success"
      : status === "inactive"
        ? "border-status-expired/40 bg-status-expired/10 text-status-expired"
        : "border-warning/40 bg-warning/15 text-foreground";
  return (
    <Badge variant="outline" className={tone}>
      {label}
    </Badge>
  );
}
