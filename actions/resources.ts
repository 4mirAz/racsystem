"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { isAdminRole, managedResourceType } from "@/lib/constants";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { deactivateResourceSchema, resourceFormSchema } from "@/lib/validations";

// UC08 (FR8): Admin Bilik urus bilik, Admin IT urus peralatan (PRD v2.25). RLS: insert dan update
// ikut peranan, tiada delete.

const NO_ACCESS: ActionResult = { ok: false, errorKey: "errors.noAccess" };
const INVALID: ActionResult = { ok: false, errorKey: "manageResources.errors.invalid" };
const SAVED: ActionResult = { ok: true, data: undefined };

// PRD v2.33: trigger database tolak nyahaktif / padam jika resource masih digunakan (RAC_RESOURCE_IN_USE:<bilangan>)
function inUseResult(message: string | undefined): ActionResult | null {
  const match = message?.match(/RAC_RESOURCE_IN_USE:(\d+)/);
  return match ? { ok: false, errorKey: "manageResources.errors.inUse", errorValues: { count: Number(match[1]) } } : null;
}

// FR8.1 - FR8.3: tambah atau edit. Kod bilik baharu BM-XX ikut nombor terakhir.
export async function saveResource(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) return NO_ACCESS;
  const parsed = resourceFormSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  const form = parsed.data;
  // PRD v2.25: Admin Bilik urus bilik, Admin IT urus equipment (RLS semak semula)
  if (form.type !== managedResourceType(user.role)) return NO_ACCESS;
  const supabase = await createClient();

  if (form.type === "room") {
    const fields = {
      name: form.name,
      status: form.status,
      capacity: form.capacity,
      floor: form.floor,
      location: form.location || null,
      facilities: form.facilities,
    };
    if (form.id) {
      const { data, error } = await supabase.from("rooms").update(fields).eq("id", form.id).select("id");
      if (error) return inUseResult(error.message) ?? INVALID;
      if (!data?.length) return INVALID;
    } else {
      const { data: codes, error: codeError } = await supabase.from("rooms").select("code");
      if (codeError) return INVALID;
      const lastNumber = z
        .array(z.object({ code: z.string() }))
        .parse(codes)
        .reduce((max, room) => Math.max(max, Number(room.code.slice(3)) || 0), 0);
      const code = `BM-${String(lastNumber + 1).padStart(2, "0")}`;
      const { error } = await supabase.from("rooms").insert({ ...fields, code });
      if (error) return INVALID;
    }
  } else {
    const fields = { name: form.name, status: form.status, total_units: form.totalUnits, specs: form.specs || null };
    // Nama peralatan unik tanpa kira huruf besar / kecil
    const { data: sameName, error: nameError } = await supabase
      .from("equipments")
      .select("id")
      .ilike("name", form.name.replace(/[\\%_]/g, "\\$&"));
    if (nameError) return INVALID;
    if (z.array(z.object({ id: z.string() })).parse(sameName).some((row) => row.id !== form.id)) return INVALID;

    const { data, error } = form.id
      ? await supabase.from("equipments").update(fields).eq("id", form.id).select("id")
      : await supabase.from("equipments").insert(fields).select("id");
    if (error) return inUseResult(error.message) ?? INVALID;
    if (!data?.length) return INVALID;
  }

  revalidatePath("/", "layout");
  return SAVED;
}

// Padam = soft delete: status inactive, sejarah kekal (DATABASE.md Section 3)
export async function deactivateResource(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) return NO_ACCESS;
  const parsed = deactivateResourceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };
  if (parsed.data.type !== managedResourceType(user.role)) return NO_ACCESS;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from(parsed.data.type === "room" ? "rooms" : "equipments")
    .update({ status: "inactive" })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return inUseResult(error.message) ?? { ok: false, errorKey: "errors.invalidInput" };
  if (!data?.length) return { ok: false, errorKey: "errors.invalidInput" };
  revalidatePath("/", "layout");
  return SAVED;
}
