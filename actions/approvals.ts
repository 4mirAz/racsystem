"use server";

import { revalidatePath } from "next/cache";

import type { ActionResult } from "@/lib/action-result";
import { rpcErrorKey } from "@/lib/rpc-errors";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { confirmReturnSchema, decideSectionSchema, reservationReasonSchema } from "@/lib/validations";
import { scheduleEmailFlush } from "@/lib/email/outbox";
import { isAdminRole } from "@/lib/constants";

// UC09: tindakan Admin. Setiap action semak sesi, peranan dan Zod di sini; fungsi database
// semak semula peranan, kemas kini dalam satu transaction, tulis activity log dan cipta notifikasi.

const NO_ACCESS: ActionResult = { ok: false, errorKey: "errors.noAccess" };
const INVALID: ActionResult = { ok: false, errorKey: "errors.invalidInput" };

async function requireAdmin(): Promise<boolean> {
  const user = await requireUser();
  // Fungsi database semak bahagian ikut peranan (Admin Bilik / Admin IT, PRD v2.25)
  return isAdminRole(user.role);
}

// FR9.1, BR7, BR8: lulus atau tolak satu bahagian. Tolak tanpa sebab ditolak di sini dan di database.
export async function decideSection(input: unknown): Promise<ActionResult> {
  if (!(await requireAdmin())) return NO_ACCESS;
  const parsed = decideSectionSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  if (parsed.data.decision === "rejected" && parsed.data.reason.length === 0) {
    return { ok: false, errorKey: "approvals.errors.reasonRequired" };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_section", {
    p_section_id: parsed.data.sectionId,
    p_decision: parsed.data.decision,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message, "approvals.errors.reasonRequired") };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

// FR9.2: sahkan permohonan batal, atau batal mana-mana tempahan aktif
export async function adminCancel(input: unknown): Promise<ActionResult> {
  if (!(await requireAdmin())) return NO_ACCESS;
  const parsed = reservationReasonSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_cancel", {
    p_reservation_id: parsed.data.reservationId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

// FR9.3: hanya Admin boleh Confirm Return
export async function confirmReturn(input: unknown): Promise<ActionResult> {
  if (!(await requireAdmin())) return NO_ACCESS;
  const parsed = confirmReturnSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_return", { p_item_id: parsed.data.itemId });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
