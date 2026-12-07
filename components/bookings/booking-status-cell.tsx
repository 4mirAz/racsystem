import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { StatusBadge } from "@/components/bookings/status-badge";
import type { BookingListRow } from "@/lib/data/bookings";
import { cn } from "@/lib/utils";

// Status keseluruhan + nota bahagian yang ditolak (BR7 v2.1), supaya penolakan tidak tersembunyi
export function BookingStatusCell({ row, className }: { row: BookingListRow; className?: string }) {
  const t = useTranslations("myBookings");

  return (
    <span className={cn("flex flex-col items-start gap-1", className)}>
      <StatusBadge status={row.status} />
      {row.rejectedSections.map((type) => (
        <span key={type} className="flex items-center gap-1 text-xs text-danger">
          <CircleAlert className="size-3.5" aria-hidden />
          {t("sectionRejected", { type })}
        </span>
      ))}
    </span>
  );
}
