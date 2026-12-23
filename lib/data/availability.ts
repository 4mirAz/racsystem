import "server-only";

import type { AvailabilityResult } from "@/lib/types";

import { heldInterval, listHoldings } from "./holding";
import { listAllResources } from "./resources";

export type AvailabilityQuery = {
  startAt: Date;
  endAt: Date;
  roomId: string | null;
  equipmentIds: string[];
  // FR3.10 (v2.24): tempahan yang sedang diubah tidak dikira sebagai pertindihan dengan dirinya
  excludeReservationId?: string | null;
};

// Overlap [mula, tamat): start < p_end DAN end > p_start. Paparan sahaja; semakan muktamad
// dibuat semula dalam transaction create_reservations (FR4.6).
export async function getAvailability(query: AvailabilityQuery): Promise<AvailabilityResult> {
  const now = new Date();
  const [holdings, { equipments }] = await Promise.all([
    listHoldings(query.startAt, query.endAt),
    listAllResources(),
  ]);
  const overlapping = holdings.filter((holding) => {
    if (query.excludeReservationId && holding.details?.reservationId === query.excludeReservationId) return false;
    const { start, end } = heldInterval(holding, now);
    return start < query.endAt.getTime() && end > query.startAt.getTime();
  });

  const roomAvailable =
    query.roomId === null ? null : !overlapping.some((holding) => holding.roomId === query.roomId);

  const equipment = query.equipmentIds.flatMap((equipmentId) => {
    const record = equipments.find((candidate) => candidate.id === equipmentId);
    if (!record) return [];
    const bookedUnits = overlapping
      .filter((holding) => holding.equipmentId === equipmentId && holding.returnStatus !== "returned")
      .reduce((sum, holding) => sum + holding.quantity, 0);
    return [
      {
        equipmentId,
        totalUnits: record.total_units,
        remainingUnits: Math.max(record.total_units - bookedUnits, 0),
      },
    ];
  });

  return { roomAvailable, equipment };
}
