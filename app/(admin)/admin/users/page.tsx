import { Users } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { EmptyState } from "@/components/layout/empty-state";
import { LinkTabs } from "@/components/layout/link-tabs";
import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { PaginationLinks } from "@/components/layout/pagination-links";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserStatusBadge } from "@/components/users/user-status-badge";
import { listUsers, USER_STATUS_FILTERS, type UserStatusFilter } from "@/lib/data/users";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

// FR13.1 (PRD v2.20): Admin sahaja. Senarai pengguna dengan tab Aktif / Tidak aktif dan carian.
export default async function ManageUsersPage({ searchParams }: PageProps<"/admin/users">) {
  // Semakan Admin di halaman juga, bukan hanya di layout (sama seperti /admin/resources)
  const user = await requireUser();
  // PRD v2.25: Urus Pengguna untuk Admin IT sahaja
  if (user.role !== "it_admin") return <NoAccess />;

  const t = await getTranslations();
  const format = await getFormatter();
  const params = await searchParams;
  const statusParam = first(params.status);
  const status: UserStatusFilter | null = USER_STATUS_FILTERS.find((value) => value === statusParam) ?? null;
  const query = first(params.q) ?? "";
  const result = await listUsers({ status, query, page: Number(first(params.page)) || 1 });

  const tabHref = (tabStatus: UserStatusFilter | null) => {
    const search = new URLSearchParams({ ...(query ? { q: query } : {}), ...(tabStatus ? { status: tabStatus } : {}) });
    const text = search.toString();
    return text ? `/admin/users?${text}` : "/admin/users";
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("nav.manageUsers")} description={t("users.description")} />

      <LinkTabs
        label={t("users.statusTabs")}
        tabs={[
          { href: tabHref(null), label: t("common.all"), isActive: status === null, count: result.counts.all },
          {
            href: tabHref("active"),
            label: t("users.statusActive"),
            isActive: status === "active",
            count: result.counts.active,
          },
          {
            href: tabHref("inactive"),
            label: t("users.statusInactive"),
            isActive: status === "inactive",
            count: result.counts.inactive,
          },
        ]}
      />

      {/* Borang GET: carian boleh dikongsi melalui URL dan berfungsi tanpa JavaScript */}
      <form
        method="get"
        action="/admin/users"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        {status && <input type="hidden" name="status" value={status} />}
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="users-q" className="text-[13px]">
            {t("users.searchLabel")}
          </Label>
          <Input
            id="users-q"
            name="q"
            type="search"
            defaultValue={query}
            placeholder={t("users.searchPlaceholder")}
            className="h-10"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="h-10">
            {t("common.search")}
          </Button>
          {query && (
            <Link href={tabHref(null)} className={cn(buttonVariants({ variant: "outline" }), "h-10")}>
              {t("common.reset")}
            </Link>
          )}
        </div>
      </form>

      {result.rows.length === 0 ? (
        <EmptyState icon={Users} title={t("users.emptyTitle")} help={t("users.emptyHelp")} />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("users.total", { count: result.total })}</p>
          <div className="rounded-xl border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("users.colName")}</TableHead>
                  <TableHead>{t("users.colDepartment")}</TableHead>
                  <TableHead>{t("users.colRole")}</TableHead>
                  <TableHead>{t("users.colStatus")}</TableHead>
                  <TableHead>{t("users.colJoined")}</TableHead>
                  <TableHead className="text-right">{t("users.colAction")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((row) => (
                  <TableRow key={row.id} data-reveal className={cn("relative", !row.isActive && "text-muted-foreground")}>
                    <TableCell className="max-w-72">
                      <Link
                        href={`/admin/users/${row.id}`}
                        className="font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none"
                      >
                        {row.fullName}
                      </Link>
                      {row.id === user.id && (
                        <span className="ml-1.5 text-xs text-muted-foreground">({t("users.you")})</span>
                      )}
                      <span className="block truncate text-xs text-muted-foreground">{row.email}</span>
                    </TableCell>
                    <TableCell className="max-w-48 truncate">{row.department ?? "-"}</TableCell>
                    <TableCell>{t(`roles.${row.role}`)}</TableCell>
                    <TableCell>
                      <UserStatusBadge
                        isActive={row.isActive}
                        label={row.isActive ? t("users.statusActive") : t("users.statusInactive")}
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {format.dateTime(new Date(row.createdAt), { day: "numeric", month: "short", year: "numeric" })}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={buttonVariants({ variant: "ghost", size: "sm" })}>{t("common.view")}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <PaginationLinks
            basePath="/admin/users"
            params={{ ...(query ? { q: query } : {}), ...(status ? { status } : {}) }}
            page={result.page}
            pageCount={result.pageCount}
          />
        </>
      )}
    </div>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
