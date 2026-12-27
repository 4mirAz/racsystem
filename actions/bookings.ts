"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { localToInstant, toLocalDate, type LocalDate } from "@/lib/datetime";
import { rpcErrorKey } from "@/lib/rpc-errors";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import {
  batchBookingRequestSchema,
  bookingUpdateSchema,
  type BookingRequest,
  bookingRequestSchema,
  checkBookingRules,
  reservationReasonSchema,
} from "@/lib/validations";
import { scheduleEmailFlush } from "@/lib/email/outbox";

// FR3: hantar tempahan. Semak sesi, peranan dan Zod di sini, kemudian create_reservations buat semakan muktamad
// (BR2 hingga BR6) dan cipta tempahan, bahagian kelulusan, log aktiviti dan notifikasi dalam satu transaction.

// Pulangan create_reservations: tempahan yang dicipta (FR3.3) dan masa mula tarikh yang dilangkau kerana bertindih (FR3.8, PRD v2.27)
const createdReservationsSchema = z.object({
  created: z.array(z.object({ id: z.string(), reference_number: z.string() })),
  failed: z.array(z.string()),
});

export type SubmittedBookings = { referenceNumbers: string[]; skippedDates: LocalDate[] };

export async function submitBooking(input: unknown): Promise<ActionResult<SubmittedBookings>> {
  const parsed = bookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorKey: "errors.invalidInput" };
  }
  const { date, ...shared } = parsed.data;
  return createReservations(shared, [date]);
}

// FR3.8 (PRD v2.27): beberapa tarikh, tarikh bertindih dilangkau dan tarikh lain tetap ditempah
export async function submitBookingBatch(input: unknown): Promise<ActionResult<SubmittedBookings>> {
  const parsed = batchBookingRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorKey: "errors.invalidInput" };
  }
  const { dates, ...shared } = parsed.data;
  return createReservations(shared, dates);
}

async function createReservations(
  shared: Omit<BookingRequest, "date">,
  dates: BookingRequest["date"][],
): Promise<ActionResult<SubmittedBookings>> {
  const user = await requireUser();
  // Admin tidak menempah (PRD Section 4)
  if (user.role !== "staff") {
    return { ok: false, errorKey: "errors.noAccess" };
  }

  const now = new Date();
  const sortedDates = [...dates].sort();
  for (const date of sortedDates) {
    const ruleError = checkBookingRules({ ...shared, date }, now);
    if (ruleError) return { ok: false, errorKey: `booking.errors.${ruleError.messageKey}` };
  }
  // FR3.9: makan / minum hanya untuk tempahan yang ada bilik
  if (shared.refreshmentProvider && !shared.roomId) {
    return { ok: false, errorKey: "errors.invalidInput" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_reservations", {
    p_booking: {
      title: shared.title,
      purpose: shared.purpose,
      refreshment_provider: shared.roomId ? (shared.refreshmentProvider ?? null) : null,
      room_id: shared.roomId,
      equipment: shared.equipment.map((line) => ({ equipment_id: line.equipmentId, quantity: line.quantity })),
      slots: sortedDates.map((date) => ({
        start_at: localToInstant(date, shared.startMinutes).toISOString(),
        end_at: localToInstant(date, shared.endMinutes).toISOString(),
      })),
    },
  });
  if (error) {
    // Booking Conflict Rate (FR10.1) dikira dari log ini, jadi percubaan bertindih direkod.
    if (error.message.includes("RAC_CONFLICT")) {
      await supabase.from("activity_logs").insert({ actor_id: user.id, action: "booking_conflict" });
    }
    return { ok: false, errorKey: rpcErrorKey(error.message) };
  }

  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  // Tempahan sudah dicipta; jika bentuk pulangan tidak dijangka, dialog tunjuk mesej tanpa nombor rujukan
  const result = createdReservationsSchema.safeParse(data);
  if (!result.success) return { ok: true, data: { referenceNumbers: [], skippedDates: [] } };
  return {
    ok: true,
    data: {
      referenceNumbers: result.data.created.map((row) => row.reference_number),
      skippedDates: result.data.failed.map((startAt) => toLocalDate(new Date(startAt))),
    },
  };
}

// BR9: batal terus jika lebih 24 jam sebelum mula. Masa disemak semula di database.
export async function cancelBooking(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (user.role !== "staff") return { ok: false, errorKey: "errors.noAccess" };
  const parsed = reservationReasonSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", {
    p_reservation_id: parsed.data.reservationId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

// BR9: kurang 24 jam, mohon dengan sebab wajib. Admin sahkan di Kelulusan.
export async function requestCancellation(input: unknown): Promise<ActionResult> {
  const user = await requireUser();
  if (user.role !== "staff") return { ok: false, errorKey: "errors.noAccess" };
  const parsed = reservationReasonSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };
  if (parsed.data.reason.length === 0) return { ok: false, errorKey: "bookingDetail.errors.reasonRequired" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_cancellation", {
    p_reservation_id: parsed.data.reservationId,
    p_reason: parsed.data.reason,
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message, "bookingDetail.errors.reasonRequired") };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

// FR3.10 (PRD v2.24): Staff ubah tempahan sendiri sebelum Admin membuat keputusan.
// Peraturan sama seperti tempahan baharu (FR3.2), kemudian update_reservation semak semula syarat edit,
// pertindihan (kecuali tempahan ini), cipta semula bahagian kelulusan, log dan notifikasi Admin.
export async function updateBooking(input: unknown): Promise<ActionResult<{ reservationId: string }>> {
  const user = await requireUser();
  if (user.role !== "staff") return { ok: false, errorKey: "errors.noAccess" };
  const parsed = bookingUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errorKey: "errors.invalidInput" };

  const { reservationId, ...request } = parsed.data;
  const ruleError = checkBookingRules(request, new Date());
  if (ruleError) return { ok: false, errorKey: `booking.errors.${ruleError.messageKey}` };
  if (request.refreshmentProvider && !request.roomId) return { ok: false, errorKey: "errors.invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_reservation", {
    p_reservation_id: reservationId,
    p_booking: {
      title: request.title,
      purpose: request.purpose,
      refreshment_provider: request.roomId ? (request.refreshmentProvider ?? null) : null,
      room_id: request.roomId,
      equipment: request.equipment.map((line) => ({ equipment_id: line.equipmentId, quantity: line.quantity })),
      start_at: localToInstant(request.date, request.startMinutes).toISOString(),
      end_at: localToInstant(request.date, request.endMinutes).toISOString(),
    },
  });
  if (error) return { ok: false, errorKey: rpcErrorKey(error.message) };
  scheduleEmailFlush(); // PRD v2.23: salinan emel notifikasi
  revalidatePath("/", "layout");
  return { ok: true, data: { reservationId } };
}
