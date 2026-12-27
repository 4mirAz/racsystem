import "server-only";

import type { CalendarScope } from "@/lib/calendar-view";
import type { CalendarEvent } from "@/lib/types";

import { listHoldings } from "./holding";

// Butiran tempahan orang lain dibuang di server untuk Staff (list_holdings), jadi tidak sampai ke pelayar.
export async function getCalendarEvents(
  scope: CalendarScope,
  rangeStart: Date,
  rangeEnd: Date,
): Promise<CalendarEvent[]> {
  const holdings = await listHoldings(rangeStart, rangeEnd);

  return holdings
    .filter((holding) => {
      if (scope.type === "rooms") return holding.roomId !== null;
      return scope.type === "room" ? holding.roomId === scope.id : holding.equipmentId === scope.id;
    })
    // Kalendar tunjuk masa tempahan sebenar sahaja, termasuk untuk peralatan lewat dipulangkan
    .filter((holding) => new Date(holding.startAt) < rangeEnd && new Date(holding.endAt) > rangeStart)
    .map(
      (holding): CalendarEvent => ({
        key: holding.itemId,
        resourceId: holding.roomId ?? holding.equipmentId ?? "",
        reservationId: holding.details?.reservationId ?? null,
        startAt: holding.startAt,
        endAt: holding.endAt,
        status: holding.status, // status bahagian bagi resource ini, bukan status keseluruhan
        isMine: holding.isMine,
        isMaintenance: holding.isMaintenance,
        quantity: holding.resourceType === "equipment" ? holding.quantity : null,
        details: holding.details
          ? {
              reference: holding.details.reference,
              title: holding.details.title,
              requesterName: holding.details.requesterName,
              department: holding.details.department,
            }
          : null,
      }),
    )
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
}
