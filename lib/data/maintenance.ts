import "server-only";

import { z } from "zod";

import { MAINTENANCE_STATUSES, type MaintenanceStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { ResourceType } from "@/lib/types";

// FR8.6 (PRD v2.26): senarai jadual penyelenggaraan satu jenis resource. RLS: Admin sahaja.
export type MaintenanceRow = {
  id: string;
  resourceType: ResourceType;
  resourceId: string;
  resourceLabel: string;
  startAt: string;
  endAt: string;
  reason: string;
  status: MaintenanceStatus;
  cancelledBookings: number;
  createdByName: string | null;
  endedAt: string | null;
};

const HISTORY_LIMIT = 50;

const rowSchema = z.object({
  id: z.string(),
  resource_type: z.enum(["room", "equipment"]),
  room_id: z.string().nullable(),
  equipment_id: z.string().nullable(),
  start_at: z.string(),
  end_at: z.string(),
  reason: z.string(),
  status: z.enum(MAINTENANCE_STATUSES),
  cancelled_bookings: z.number(),
  ended_at: z.string().nullable(),
  creator: z.object({ full_name: z.string() }).nullable(),
  room: z.object({ code: z.string(), name: z.string() }).nullable(),
  equipment: z.object({ name: z.string() }).nullable(),
});

const COLUMNS =
  "id, resource_type, room_id, equipment_id, start_at, end_at, reason, status, cancelled_bookings, ended_at, " +
  "creator:profiles!maintenance_schedules_created_by_fkey(full_name), room:rooms(code, name), equipment:equipments(name)";

// Aktif (scheduled, in_progress) semuanya, ikut masa mula. Sejarah: 50 terkini.
export async function listMaintenance(
  resourceType: ResourceType,
): Promise<{ active: MaintenanceRow[]; history: MaintenanceRow[] }> {
  const supabase = await createClient();
  const [active, history] = await Promise.all([
    supabase
      .from("maintenance_schedules")
      .select(COLUMNS)
      .eq("resource_type", resourceType)
      .in("status", ["scheduled", "in_progress"])
      .order("start_at", { ascending: true }),
    supabase
      .from("maintenance_schedules")
      .select(COLUMNS)
      .eq("resource_type", resourceType)
      .in("status", ["completed", "cancelled"])
      .order("start_at", { ascending: false })
      .limit(HISTORY_LIMIT),
  ]);
  if (active.error || history.error) {
    throw new Error(`maintenance_schedules failed: ${(active.error ?? history.error)?.code}`);
  }
  return { active: toRows(active.data), history: toRows(history.data) };
}

function toRows(data: unknown): MaintenanceRow[] {
  return z
    .array(rowSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      resourceType: row.resource_type,
      resourceId: row.room_id ?? row.equipment_id ?? "",
      resourceLabel: row.room ? `${row.room.code} · ${row.room.name}` : (row.equipment?.name ?? ""),
      startAt: row.start_at,
      endAt: row.end_at,
      reason: row.reason,
      status: row.status,
      cancelledBookings: row.cancelled_bookings,
      createdByName: row.creator?.full_name ?? null,
      endedAt: row.ended_at,
    }));
}
