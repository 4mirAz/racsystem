"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { localToInstant } from "@/lib/datetime";
import { rpcErrorKey } from "@/lib/rpc-errors";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { waitingListActionSchema, waitingListJoinSchema } from "@/lib/validations";
import { scheduleEmailFlush } from "@/lib/email/outbox";

// UC07: waiting list (BR10). Giliran FIFO dan 2 jam claim diurus oleh fungsi database.

const NO_ACCESS: ActionResult = { ok: false, errorKey: "errors.noAccess" };
const INVALID: ActionResult = { ok: false, errorKey: "errors.invalidInput" };

// FR5.1: sertai giliran untuk slot yang penuh, satu entri bagi setiap resource
export async function joinWaitingList(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (user.role !== "staff") return NO_ACCESS;
  const parsed = waitingListJoinSchema.safeParse(input);
  if (!parsed.success || parsed.data.endMinutes <= parsed.data.startMinutes) return INVALID;

  const { date, startMinutes, endMinutes, resources } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("join_waiting_list", {
    p_start: localToInstant(date, startMinutes).toISOString(),
    p_end: localToInstant(date, endMinutes).toISOString(),
    p_resources: resources,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

// FR5.4 / FR5.5: claim atau keluar dari giliran
export async function waitingListAction(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (user.role !== "staff") return NO_ACCESS;
  const parsed = waitingListActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const supabase = await createClient();
  const { error } = await supabase.rpc("waiting_list_action", {
    p_entry_id: parsed.data.entryId,
    p_action: parsed.data.action,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
