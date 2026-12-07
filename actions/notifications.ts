"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { markNotificationsSchema } from "@/lib/validations";

// FR7.3: tandakan satu atau semua notifikasi sendiri sebagai dibaca.
// RLS dan hak lajur: penerima sahaja, lajur is_read sahaja.
export async function markNotifications(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = markNotificationsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };

  const supabase = await createClient();
  let query = supabase.from("notifications").update({ is_read: true }).eq("recipient_id", user.id).eq("is_read", false);
  if (parsed.data.notificationId) query = query.eq("id", parsed.data.notificationId);
  const { error } = await query;
  if (error) return { ok: false, errorKey: "errors.invalidInput" };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
