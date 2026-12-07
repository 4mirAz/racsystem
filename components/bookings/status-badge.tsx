import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { BookingStatus, WaitingListStatus } from "@/lib/constants";
import { STATUS_BADGE_CLASSES } from "@/lib/status-styles";
import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
  className,
}: {
  status: BookingStatus | WaitingListStatus;
  className?: string;
}) {
  const t = useTranslations("status");

  return (
    <Badge variant="outline" className={cn(STATUS_BADGE_CLASSES[status], className)}>
      {t(status)}
    </Badge>
  );
}
