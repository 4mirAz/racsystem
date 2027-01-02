import "server-only";

import { z } from "zod";

import {
  APPROVAL_SECTION_STATUSES,
  BOOKING_STATUSES,
  REFRESHMENT_PROVIDERS,
} from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { ResourceType } from "@/lib/types";

import type { BookingDetail, BookingListRow } from "./bookings";

// Fasa 2: Tempahan Saya dan butiran tempahan dari Supabase. RLS hadkan kepada pemilik dan Admin.
// Label bilik dan peralatan diambil melalui join dalam query yang sama (elak N+1).

const resourceType = z.enum(["room", "equipment"]);
const roomRef = z.object({ code: z.string(), name: z.string() }).nullable();
const equipmentRef = z.object({ name: z.string() }).nullable();

const listRowSchema = z.object({
  id: z.string(),
  reference_number: z.string(),
  title: z.string(),
  start_at: z.string(),
  end_at: z.string(),
  status: z.enum(BOOKING_STATUSES),
  cancel_requested_at: z.string().nullable(),
  approval_sections: z.array(z.object({ section_type: resourceType, status: z.enum(APPROVAL_SECTION_STATUSES) })),
  reservation_items: z.array(
    z.object({ resource_type: resourceType, quantity: z.number(), rooms: roomRef, equipments: equipmentRef }),
  ),
});

const detailSchema = z.object({
  id: z.string(),
  reference_number: z.string(),
  title: z.string(),
  purpose: z.string().nullable(),
  refreshment_provider: z.enum(REFRESHMENT_PROVIDERS).nullable(),
  start_at: z.string(),
  end_at: z.string(),
  status: z.enum(BOOKING_STATUSES),
  created_at: z.string(),
  requester_id: z.string(),
  cancel_reason: z.string().nullable(),
  cancel_request_reason: z.string().nullable(),
  cancel_requested_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  requester: z
    .object({
      full_name: z.string(),
      department: z.string().nullable(),
      position: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
  approval_sections: z.array(
    z.object({
      id: z.string(),
      section_type: resourceType,
      status: z.enum(APPROVAL_SECTION_STATUSES),
      decided_at: z.string().nullable(),
      rejection_reason: z.string().nullable(),
      auto_rejected: z.boolean(),
      // Staff tidak boleh baca profil Admin (RLS), jadi nama pembuat keputusan null untuk Staff
      decider: z.object({ full_name: z.string() }).nullable(),
    }),
  ),
  reservation_items: z.array(
    z.object({
      id: z.string(),
      resource_type: resourceType,
      room_id: z.string().nullable(),
      equipment_id: z.string().nullable(),
      quantity: z.number(),
      return_status: z.enum(["not_required", "pending", "returned"]),
      returned_at: z.string().nullable(),
      rooms: roomRef,
      equipments: equipmentRef,
    }),
  ),
});

const iso = (value: string) => new Date(value).toISOString();
const isoOrNull = (value: string | null) => (value ? iso(value) : null);

function labelOf(item: { resource_type: ResourceType; rooms: z.infer<typeof roomRef>; equipments: z.infer<typeof equipmentRef> }) {
  if (item.resource_type === "room") return item.rooms ? `${item.rooms.code} · ${item.rooms.name}` : "";
  return item.equipments?.name ?? "";
}

// Tempahan seorang pengguna: Staff untuk diri sendiri, Admin untuk sejarah pengguna (FR13.3). RLS tetap terpakai.
export async function listSupabaseBookings(userId: string): Promise<BookingListRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reservations")
    .select(
      "id, reference_number, title, start_at, end_at, status, cancel_requested_at, approval_sections(section_type, status), reservation_items(resource_type, quantity, rooms(code, name), equipments(name))",
    )
    .eq("requester_id", userId)
    .order("start_at", { ascending: false });
  if (error) {
    throw new Error(`Failed to load bookings: ${error.code}`);
  }

  const now = Date.now();
  return z
    .array(listRowSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      reference: row.reference_number,
      title: row.title,
      startAt: iso(row.start_at),
      endAt: iso(row.end_at),
      status: row.status,
      resources: row.reservation_items.map((item) => ({
        type: item.resource_type,
        label: labelOf(item),
        quantity: item.quantity,
      })),
      rejectedSections:
        row.status === "rejected"
          ? []
          : row.approval_sections.filter((section) => section.status === "rejected").map((section) => section.section_type),
      isEditable:
        row.status === "pending" &&
        row.cancel_requested_at === null &&
        new Date(row.start_at).getTime() > now &&
        row.approval_sections.every((section) => section.status === "pending"),
    }));
}

export async function getSupabaseBookingDetail(reservationId: string): Promise<BookingDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reservations")
    .select(
      `id, reference_number, title, purpose, refreshment_provider, start_at, end_at, status, created_at, requester_id,
       cancel_reason, cancel_request_reason, cancel_requested_at, cancelled_at,
       requester:profiles!reservations_requester_id_fkey(full_name, department, position, phone),
       approval_sections(id, section_type, status, decided_at, rejection_reason, auto_rejected,
         decider:profiles!approval_sections_decided_by_fkey(full_name)),
       reservation_items(id, resource_type, room_id, equipment_id, quantity, return_status, returned_at, rooms(code, name), equipments(name))`,
    )
    .eq("id", reservationId)
    .maybeSingle();
  if (error || !data) {
    return null;
  }

  const row = detailSchema.parse(data);
  return {
    id: row.id,
    reference: row.reference_number,
    title: row.title,
    purpose: row.purpose,
    refreshmentProvider: row.refreshment_provider,
    startAt: iso(row.start_at),
    endAt: iso(row.end_at),
    status: row.status,
    createdAt: iso(row.created_at),
    requesterId: row.requester_id,
    requesterName: row.requester?.full_name ?? "",
    requesterDepartment: row.requester?.department ?? null,
    requesterPosition: row.requester?.position ?? null,
    requesterPhone: row.requester?.phone ?? null,
    cancelReason: row.cancel_reason,
    cancelRequestReason: row.cancel_request_reason,
    cancelRequestedAt: isoOrNull(row.cancel_requested_at),
    cancelledAt: isoOrNull(row.cancelled_at),
    sections: [...row.approval_sections]
      .sort((a, b) => (a.section_type === "room" ? 0 : 1) - (b.section_type === "room" ? 0 : 1))
      .map((section) => ({
        id: section.id,
        type: section.section_type,
        status: section.status,
        decidedByName: section.decider?.full_name ?? null,
        decidedAt: isoOrNull(section.decided_at),
        rejectionReason: section.rejection_reason,
        autoRejected: section.auto_rejected,
        items: row.reservation_items
          .filter((item) => item.resource_type === section.section_type)
          .map((item) => ({
            id: item.id,
            resourceId: item.room_id ?? item.equipment_id,
            label: labelOf(item),
            quantity: item.quantity,
            returnStatus: item.return_status,
            returnedAt: isoOrNull(item.returned_at),
          })),
      })),
  };
}
