import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { BookingStatusCell } from "@/components/bookings/booking-status-cell";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BookingListRow } from "@/lib/data/bookings";

import { BookingResources } from "./booking-resources";

// DESIGN_SYSTEM Section 10: Rujukan, Tajuk, Tarikh Masa, Resource, Status, Tindakan View.
// Klik baris buka butiran (pautan tajuk meliputi seluruh baris).
// allowEdit: My Bookings Staff sahaja (FR3.10, PRD v2.24). Sejarah pengguna Admin tiada butang Edit.
export async function BookingsTable({ rows, allowEdit = false }: { rows: BookingListRow[]; allowEdit?: boolean }) {
  const t = await getTranslations("myBookings");
  const tCommon = await getTranslations("common");
  const format = await getFormatter();

  return (
    <div className="rounded-xl border border-border bg-surface">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("colReference")}</TableHead>
            <TableHead>{t("colTitle")}</TableHead>
            <TableHead>{t("colDateTime")}</TableHead>
            <TableHead>{t("colResource")}</TableHead>
            <TableHead>{t("colStatus")}</TableHead>
            <TableHead className="text-right">{t("colAction")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const start = new Date(row.startAt);
            const end = new Date(row.endAt);
            return (
              <TableRow key={row.id} className="relative" data-reveal>
                <TableCell className="font-mono text-[13px] font-semibold">{row.reference}</TableCell>
                <TableCell className="max-w-64">
                  <Link
                    href={`/bookings/${row.id}`}
                    className="block truncate font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
                  >
                    {row.title}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {format.dateTime(start, { day: "numeric", month: "short", year: "numeric" })}
                  <span className="block text-xs text-muted-foreground">
                    {format.dateTime(start, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} –{" "}
                    {format.dateTime(end, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
                  </span>
                </TableCell>
                <TableCell className="max-w-56">
                  <BookingResources resources={row.resources} />
                </TableCell>
                <TableCell>
                  <BookingStatusCell row={row} />
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {allowEdit && row.isEditable && (
                    // relative z-10: di atas pautan baris supaya butang Edit boleh diklik sendiri
                    <Link
                      href={`/bookings/${row.id}/edit`}
                      className={buttonVariants({ variant: "outline", size: "sm", className: "relative z-10 mr-1" })}
                    >
                      {t("edit")}
                    </Link>
                  )}
                  <span className={buttonVariants({ variant: "ghost", size: "sm" })} aria-hidden>
                    {tCommon("view")}
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
