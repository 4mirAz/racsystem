import { CircleAlert } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/bookings/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { BookingSectionDetail } from "@/lib/data/bookings";

// Kad satu bahagian kelulusan (bilik atau equipment): keputusan, sebab tolak, siapa dan bila, status pulangan.
// actions: butang Approve / Reject untuk Admin (halaman Approvals).
export async function SectionCard({ section, actions }: { section: BookingSectionDetail; actions?: ReactNode }) {
  const t = await getTranslations("bookingDetail");
  const format = await getFormatter();
  const dateTime = (iso: string) =>
    format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{section.type === "room" ? t("sectionRoom") : t("sectionEquipment")}</CardTitle>
        <CardAction>
          <StatusBadge status={section.status} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="flex flex-col divide-y divide-border">
          {section.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
              <span>
                {item.label}
                {section.type === "equipment" && <span className="text-muted-foreground tabular-nums"> × {item.quantity}</span>}
              </span>
              {section.type === "equipment" && (
                <span className="text-xs text-muted-foreground">
                  {item.returnStatus === "returned" && item.returnedAt
                    ? t("returned", { date: dateTime(item.returnedAt) })
                    : item.returnStatus === "pending"
                      ? t("returnPending")
                      : t("returnNotRequired")}
                </span>
              )}
            </li>
          ))}
        </ul>

        {section.status === "rejected" && (section.autoRejected || section.rejectionReason) && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertTitle>{t("rejectionReason")}</AlertTitle>
            {/* PRD v2.33: sebab penolakan automatik ikut bahasa pengguna */}
            <AlertDescription>{section.autoRejected ? t("autoRejectedReason") : section.rejectionReason}</AlertDescription>
          </Alert>
        )}

        <p className="text-xs text-muted-foreground">
          {/* Staff tidak boleh baca profil Admin (RLS), jadi nama mungkin tiada walaupun sudah diputuskan */}
          {section.decidedAt
            ? section.decidedByName
              ? t("decidedBy", { name: section.decidedByName, date: dateTime(section.decidedAt) })
              : t("decidedOn", { date: dateTime(section.decidedAt) })
            : t("awaitingDecision")}
        </p>

        {actions}
      </CardContent>
    </Card>
  );
}
