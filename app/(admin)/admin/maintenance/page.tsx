import { Wrench } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { LinkTabs } from "@/components/layout/link-tabs";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { EndMaintenanceButton } from "@/components/maintenance/end-maintenance-button";
import { MaintenanceFormDialog } from "@/components/maintenance/maintenance-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isAdminRole, managedResourceType, type MaintenanceStatus } from "@/lib/constants";
import { listMaintenance, type MaintenanceRow } from "@/lib/data/maintenance";
import { listAllResources } from "@/lib/data/resources";
import { toLocalDate } from "@/lib/datetime";
import { requireUser } from "@/lib/session";

const TABS = ["active", "history"] as const;
type Tab = (typeof TABS)[number];

// Warna status jadual guna token sedia ada (DESIGN_SYSTEM Section 6), tiada palet baharu
const STATUS_TONE: Record<MaintenanceStatus, string> = {
  scheduled: "border-status-pending/40 bg-status-pending/15 text-foreground",
  in_progress: "border-warning/40 bg-warning/15 text-foreground",
  completed: "border-status-completed/40 bg-status-completed/15 text-status-completed",
  cancelled: "border-status-cancelled/40 bg-status-cancelled/15 text-status-cancelled",
};

// FR8.6 (PRD v2.26): jadual penyelenggaraan. Admin Bilik nampak bilik, Admin IT nampak peralatan.
export default async function MaintenancePage({ searchParams }: PageProps<"/admin/maintenance">) {
  const user = await requireUser();
  if (!isAdminRole(user.role)) return <NoAccess />;
  const resourceType = managedResourceType(user.role);
  if (!resourceType) return <NoAccess />;

  const t = await getTranslations();
  const format = await getFormatter();
  const params = await searchParams;
  const tabParam = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const tab: Tab = TABS.find((value) => value === tabParam) ?? "active";

  const [schedules, { rooms, equipments }] = await Promise.all([
    listMaintenance(resourceType),
    listAllResources(),
  ]);
  const options =
    resourceType === "room"
      ? rooms.filter((room) => room.status !== "inactive").map((room) => ({ id: room.id, label: `${room.code} · ${room.name}` }))
      : equipments.filter((item) => item.status !== "inactive").map((item) => ({ id: item.id, label: item.name }));
  const rows = tab === "active" ? schedules.active : schedules.history;

  const formatRange = (row: MaintenanceRow) => {
    const dateOptions = { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
    return `${format.dateTime(new Date(row.startAt), dateOptions)} – ${format.dateTime(new Date(row.endAt), dateOptions)}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t("nav.maintenance")}
        description={t(resourceType === "room" ? "maintenance.descriptionRooms" : "maintenance.descriptionEquipment")}
        actions={<MaintenanceFormDialog resourceType={resourceType} resources={options} defaultDate={toLocalDate(new Date())} />}
      />
      <LinkTabs
        label={t("nav.maintenance")}
        tabs={[
          { href: "/admin/maintenance", label: t("maintenance.tabActive"), isActive: tab === "active", count: schedules.active.length },
          { href: "/admin/maintenance?tab=history", label: t("maintenance.tabHistory"), isActive: tab === "history", count: schedules.history.length },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Wrench}
          title={t(tab === "active" ? "maintenance.emptyActive" : "maintenance.emptyHistory")}
          help={tab === "active" ? t("maintenance.emptyActiveHelp") : undefined}
        />
      ) : (
        <div className="rounded-xl border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t(resourceType === "room" ? "maintenance.room" : "maintenance.equipment")}</TableHead>
                <TableHead>{t("maintenance.period")}</TableHead>
                <TableHead>{t("maintenance.reason")}</TableHead>
                <TableHead>{t("maintenance.status")}</TableHead>
                <TableHead>{t("maintenance.cancelledBookings")}</TableHead>
                <TableHead>{t("maintenance.createdBy")}</TableHead>
                {tab === "active" && <TableHead className="text-right">{t("maintenance.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} data-reveal>
                  <TableCell className="font-medium">{row.resourceLabel}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{formatRange(row)}</TableCell>
                  <TableCell className="max-w-64 whitespace-normal">{row.reason}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={STATUS_TONE[row.status]}>
                      {t(`maintenance.statuses.${row.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">{row.cancelledBookings}</TableCell>
                  <TableCell>{row.createdByName ?? "—"}</TableCell>
                  {tab === "active" && (
                    <TableCell className="text-right">
                      <EndMaintenanceButton
                        maintenanceId={row.id}
                        label={row.resourceLabel}
                        isRunning={row.status === "in_progress"}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
