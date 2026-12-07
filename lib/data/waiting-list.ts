import "server-only";

import { z } from "zod";

import type { WaitingListStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { Profile, ResourceType, WaitingListEntry } from "@/lib/types";

import { itemLabel } from "./lookups";
import { loadSnapshot } from "./snapshot";

export type WaitingListRow = {
  id: string;
  resourceType: ResourceType;
  resourceId: string;
  resourceLabel: string;
  startAt: string;
  endAt: string;
  quantity: number;
  title: string | null;
  status: WaitingListStatus;
  position: number | null; // hanya untuk waiting / notified
  expiresAt: string | null;
};

const QUEUED_STATUSES: readonly WaitingListStatus[] = ["waiting", "notified"];

// FR5.6: entri notified yang lepas expires_at dipapar expired. Status sebenar ditulis oleh
// run_maintenance yang dipanggil di layout.
export async function listMyWaitingList(user: Profile, now: Date): Promise<WaitingListRow[]> {
  const snapshot = await loadSnapshot();
  const entries = snapshot.waitingList.map((entry) => withLazyExpiry(entry, now));
  // RLS hanya pulangkan entri sendiri, jadi kedudukan giliran dikira di database
  const positions = await loadPositions();

  return entries
    .filter((entry) => entry.user_id === user.id)
    .map((entry) => ({
      id: entry.id,
      resourceType: entry.resource_type,
      resourceId: entry.room_id ?? entry.equipment_id ?? "",
      resourceLabel: itemLabel(entry, snapshot),
      startAt: entry.desired_start_at,
      endAt: entry.desired_end_at,
      quantity: entry.desired_quantity,
      title: entry.desired_title,
      status: entry.status,
      position: QUEUED_STATUSES.includes(entry.status)
        ? (positions.get(entry.id) ?? null)
        : null,
      expiresAt: entry.status === "notified" ? entry.expires_at : null,
    }))
    .sort((a, b) => statusOrder(a.status) - statusOrder(b.status) || a.startAt.localeCompare(b.startAt));
}

// Admin sahaja (RLS beri Admin semua entri)
export async function countActiveWaitingList(now: Date): Promise<number> {
  return (await loadSnapshot()).waitingList
    .map((entry) => withLazyExpiry(entry, now))
    .filter((entry) => QUEUED_STATUSES.includes(entry.status)).length;
}

function withLazyExpiry(entry: WaitingListEntry, now: Date): WaitingListEntry {
  const isExpired = entry.status === "notified" && entry.expires_at !== null && new Date(entry.expires_at) <= now;
  return isExpired ? { ...entry, status: "expired" } : entry;
}


function statusOrder(status: WaitingListStatus): number {
  return ["notified", "waiting", "claimed", "expired", "left"].indexOf(status);
}

const positionRowSchema = z.object({ entry_id: z.string(), queue_position: z.number() });

async function loadPositions(): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_waiting_list_positions");
  if (error) {
    throw new Error(`my_waiting_list_positions failed: ${error.code}`);
  }
  return new Map(z.array(positionRowSchema).parse(data).map((row) => [row.entry_id, row.queue_position]));
}
