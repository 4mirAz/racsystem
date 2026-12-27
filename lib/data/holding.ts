import "server-only";

import { z } from "zod";

import { ACTIVE_BOOKING_STATUSES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { ActiveBookingStatus, ResourceType, ReturnStatus } from "@/lib/types";

// Item yang sedang memegang slot. Satu sumber untuk kalendar (FR6), availability (FR4.6)
// dan katalog "sekarang" (FR4.5). details null bila penonton bukan pemilik dan bukan Admin (FR6.4).
export type Holding = {
  itemId: string;
  resourceType: ResourceType;
  roomId: string | null;
  equipmentId: string | null;
  quantity: number;
  returnStatus: ReturnStatus;
  startAt: string;
  endAt: string;
  // Status bahagian kelulusan item ini (pending / approved), untuk warna blok kalendar
  status: ActiveBookingStatus;
  isMine: boolean;
  // FR8.6 (PRD v2.26): blok tempoh penyelenggaraan, bukan tempahan
  isMaintenance: boolean;
  details: {
    reservationId: string;
    reference: string;
    title: string;
    requesterName: string;
    department: string | null;
  } | null;
};

// Tetingkap [from, to). Peralatan lewat dipulangkan sentiasa disertakan (BR5, PRD v2.5).
// Fungsi list_holdings (security definer) buang butiran orang lain di database (FR6.4).
export async function listHoldings(from: Date, to: Date): Promise<Holding[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_holdings", {
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  });
  if (error) {
    throw new Error(`list_holdings failed: ${error.code}`);
  }

  return z
    .array(holdingRowSchema)
    .parse(data)
    .map((row) => ({
      itemId: row.item_id,
      resourceType: row.resource_type,
      roomId: row.room_id,
      equipmentId: row.equipment_id,
      quantity: row.quantity,
      returnStatus: row.return_status,
      startAt: new Date(row.start_at).toISOString(),
      endAt: new Date(row.end_at).toISOString(),
      status: row.section_status,
      isMine: row.is_mine,
      isMaintenance: row.is_maintenance,
      details:
        row.reservation_id && row.reference_number && row.title !== null
          ? {
              reservationId: row.reservation_id,
              reference: row.reference_number,
              title: row.title,
              requesterName: row.requester_name ?? "",
              department: row.requester_department,
            }
          : null,
    }));
}

// BR5 (PRD v2.5): equipment yang belum dipulangkan selepas tempahan tamat masih dikira dipinjam
// sehingga Admin Confirm Return, jadi tempoh pegangannya tiada had hujung.
export function heldInterval(holding: Holding, now: Date): { start: number; end: number } {
  const start = new Date(holding.startAt).getTime();
  const end = new Date(holding.endAt).getTime();
  return { start, end: isOverdueLoan(holding, now) ? Number.POSITIVE_INFINITY : end };
}

export function isOverdueLoan(holding: Pick<Holding, "resourceType" | "returnStatus" | "endAt">, now: Date): boolean {
  return holding.resourceType === "equipment" && holding.returnStatus === "pending" && new Date(holding.endAt) <= now;
}

// ---------------------------------------------------------------------------

const holdingRowSchema = z.object({
  item_id: z.string(),
  resource_type: z.enum(["room", "equipment"]),
  room_id: z.string().nullable(),
  equipment_id: z.string().nullable(),
  quantity: z.number(),
  return_status: z.enum(["not_required", "pending", "returned"]),
  start_at: z.string(),
  end_at: z.string(),
  section_status: z.enum(ACTIVE_BOOKING_STATUSES),
  is_mine: z.boolean(),
  reservation_id: z.string().nullable(),
  reference_number: z.string().nullable(),
  title: z.string().nullable(),
  requester_name: z.string().nullable(),
  requester_department: z.string().nullable(),
  is_maintenance: z.boolean(),
});
