"use client";

import { useTranslations } from "next-intl";

import { useNow } from "@/components/calendar/use-now";
import { durationValues } from "@/components/bookings/format-duration";

// Baki masa untuk claim (BR10: 2 jam). Dikemas kini setiap 30 saat.
export function Countdown({ expiresAt, nowIso }: { expiresAt: string; nowIso: string }) {
  const t = useTranslations();
  const now = useNow(nowIso, 30_000);
  const minutesLeft = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 60_000));

  if (minutesLeft === 0) {
    return <span className="text-sm font-medium text-danger">{t("status.expired")}</span>;
  }
  return (
    <span className="text-sm font-medium" role="timer">
      {t("waitingPage.timeLeft", { time: t("booking.durationValue", durationValues(minutesLeft)) })}
    </span>
  );
}
