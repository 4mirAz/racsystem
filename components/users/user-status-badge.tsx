import { Badge } from "@/components/ui/badge";

// Sama seperti status resource: aktif hijau, tidak aktif kelabu (DESIGN_SYSTEM Section 6)
export function UserStatusBadge({ isActive, label }: { isActive: boolean; label: string }) {
  return (
    <Badge
      variant="outline"
      className={
        isActive
          ? "border-success/40 bg-success/10 text-success"
          : "border-status-expired/40 bg-status-expired/10 text-status-expired"
      }
    >
      {label}
    </Badge>
  );
}
