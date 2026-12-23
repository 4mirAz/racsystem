"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { rpcErrorKey } from "@/lib/rpc-errors";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { setUserActiveSchema } from "@/lib/validations";
import { scheduleEmailFlush } from "@/lib/email/outbox";

// FR13.2 (PRD v2.20): Admin nyahaktif pengguna yang berhenti atau aktifkan semula.
// Fungsi set_user_active semak peranan sekali lagi, batal tempahan akan datang, tamatkan
// waiting list, dan tulis activity_logs dalam satu transaction.
export async function setUserActive(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  // PRD v2.25: Admin IT sahaja
  if (user.role !== "it_admin") return { ok: false, errorKey: "errors.noAccess" };

  const parsed = setUserActiveSchema.safeParse(input);
  if (!parsed.success) {
    const isMissingReason = typeof input === "object" && input !== null && "active" in input && input.active === false;
    return { ok: false, errorKey: isMissingReason ? "users.errors.reasonRequired" : "errors.invalidInput" };
  }
  if (parsed.data.userId === user.id) return { ok: false, errorKey: "users.errors.self" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_active", {
    p_user_id: parsed.data.userId,
    p_active: parsed.data.active,
    p_reason: parsed.data.active ? null : parsed.data.reason,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message, "users.errors.reasonRequired") };

  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
