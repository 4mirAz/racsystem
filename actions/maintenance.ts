"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { isAdminRole, managedResourceType } from "@/lib/constants";
import { localToInstant } from "@/lib/datetime";
import { scheduleEmailFlush } from "@/lib/email/outbox";
import { rpcErrorKey } from "@/lib/rpc-errors";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { endMaintenanceSchema, maintenanceFormSchema } from "@/lib/validations";

// FR8.6 (PRD v2.26): jadual penyelenggaraan. Admin Bilik untuk bilik, Admin IT untuk peralatan.
// Fungsi database semak semula peranan, kunci resource, batal tempahan bertindih dan tulis log.

const NO_ACCESS: ActionResult<never> = { ok: false, errorKey: "errors.noAccess" };
const scheduleResultSchema = z.object({ id: z.uuid(), cancelled: z.number().int() });

export async function scheduleMaintenance(input: unknown): Promise<ActionResult<{ cancelled: number }>> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) return NO_ACCESS;
  const parsed = maintenanceFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };
  const form = parsed.data;
  if (form.resourceType !== managedResourceType(user.role)) return NO_ACCESS;

  const startAt = localToInstant(form.startDate, form.startMinutes);
  const endAt = localToInstant(form.endDate, form.endMinutes);
  if (endAt <= startAt) return { ok: false, errorKey: "maintenance.errors.endBeforeStart" };
  if (endAt <= new Date()) return { ok: false, errorKey: "maintenance.errors.endPast" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("schedule_maintenance", {
    p_resource_type: form.resourceType,
    p_resource_id: form.resourceId,
    p_start: startAt.toISOString(),
    p_end: endAt.toISOString(),
    p_reason: form.reason,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message, "maintenance.errors.reasonRequired") };
  const result = scheduleResultSchema.safeParse(data);

  scheduleEmailFlush(); // notifikasi booking_cancelled kepada Staff yang tempahannya dibatalkan
  revalidatePath("/", "layout");
  return { ok: true, data: { cancelled: result.success ? result.data.cancelled : 0 } };
}

// Batal jadual yang belum bermula, atau tamatkan awal tempoh yang sedang berjalan
export async function endMaintenance(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (!isAdminRole(user.role)) return NO_ACCESS;
  const parsed = endMaintenanceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("end_maintenance", { p_maintenance_id: parsed.data.maintenanceId });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
