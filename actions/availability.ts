"use server";

import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { getAvailability } from "@/lib/data/availability";
import { isLocalDate, localToInstant } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import type { AvailabilityResult } from "@/lib/types";
import { MAX_EQUIPMENT_LINES } from "@/lib/validations";

const availabilityInputSchema = z
  .object({
    date: z.string().refine(isLocalDate),
    startMinutes: z.number().int().min(0).max(24 * 60),
    endMinutes: z.number().int().min(0).max(24 * 60),
    roomId: z.uuid().nullable(),
    equipmentIds: z.array(z.uuid()).max(MAX_EQUIPMENT_LINES),
    excludeReservationId: z.uuid().nullable().optional(), // FR3.10 (v2.24)
  })
  .refine((input) => input.endMinutes > input.startMinutes);

// UC04: paparan baki dan konflik dalam borang. Tiada mutasi.
export async function checkAvailability(input: unknown): Promise<ActionResult<AvailabilityResult>> {
  await requireUser();

  const parsed = availabilityInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorKey: "errors.invalidInput" };
  }

  const { date, startMinutes, endMinutes, roomId, equipmentIds, excludeReservationId } = parsed.data;
  const result = await getAvailability({
    startAt: localToInstant(date, startMinutes),
    endAt: localToInstant(date, endMinutes),
    roomId,
    equipmentIds,
    excludeReservationId,
  });

  return { ok: true, data: result };
}
