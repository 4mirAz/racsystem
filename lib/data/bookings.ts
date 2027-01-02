import "server-only";

import { ACTIVE_BOOKING_STATUSES, type ApprovalSectionStatus, type BookingStatus, isAdminRole, type RefreshmentProvider } from "@/lib/constants";
import { type LocalDate, toLocalDate } from "@/lib/datetime";
import type { Profile, Reservation, ResourceType, ReturnStatus } from "@/lib/types";

import { getSupabaseBookingDetail, listSupabaseBookings } from "./bookings-supabase";
import { itemLabel, profileSummary } from "./lookups";
import type { Snapshot } from "./snapshot";

export const BOOKINGS_PAGE_SIZE = 10;

export type BookingResource = { type: ResourceType; label: string; quantity: number };

export type BookingListRow = {
  id: string;
  reference: string;
  title: string;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  resources: BookingResource[];
  // BR7 v2.1: bahagian yang ditolak dalam tempahan yang masih Approved (bahagian lain kekal)
  rejectedSections: ResourceType[];
  // FR3.10 (PRD v2.24): pending, semua bahagian pending, belum bermula, tiada permohonan batal
  isEditable: boolean;
};

export type BookingListFilters = {
  status: BookingStatus | null;
  query: string;
  from: LocalDate | null;
  to: LocalDate | null;
  resourceType: ResourceType | null;
  page: number;
};

// FR3.4: tempahan sendiri sahaja, terbaru dahulu, dengan tab status, carian dan tapis.
export async function listMyBookings(
  user: Profile,
  filters: BookingListFilters,
): Promise<{ rows: BookingListRow[]; total: number; pageCount: number; page: number }> {
  const query = filters.query.trim().toLowerCase();
  const allRows = await listSupabaseBookings(user.id);

  const rows = allRows
    .filter((row) => !filters.status || row.status === filters.status)
    .filter((row) => !filters.resourceType || row.resources.some((resource) => resource.type === filters.resourceType))
    .filter((row) => !filters.from || toLocalDate(new Date(row.startAt)) >= filters.from)
    .filter((row) => !filters.to || toLocalDate(new Date(row.startAt)) <= filters.to)
    .filter(
      (row) =>
        !query ||
        row.reference.toLowerCase().includes(query) ||
        row.title.toLowerCase().includes(query) ||
        row.resources.some((resource) => resource.label.toLowerCase().includes(query)),
    )
    .sort((a, b) => b.startAt.localeCompare(a.startAt));

  const pageCount = Math.max(1, Math.ceil(rows.length / BOOKINGS_PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page), pageCount);
  return {
    rows: rows.slice((page - 1) * BOOKINGS_PAGE_SIZE, page * BOOKINGS_PAGE_SIZE),
    total: rows.length,
    pageCount,
    page,
  };
}

export type BookingSectionDetail = {
  id: string;
  type: ResourceType;
  status: ApprovalSectionStatus;
  decidedByName: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  autoRejected: boolean;
  items: {
    id: string;
    resourceId: string | null; // room_id atau equipment_id, untuk borang edit (PRD v2.24)
    label: string;
    quantity: number;
    returnStatus: ReturnStatus;
    returnedAt: string | null;
  }[];
};

export type BookingDetail = {
  id: string;
  reference: string;
  title: string;
  purpose: string | null;
  refreshmentProvider: RefreshmentProvider | null;
  startAt: string;
  endAt: string;
  status: BookingStatus;
  createdAt: string;
  requesterId: string;
  requesterName: string;
  requesterDepartment: string | null;
  requesterPosition: string | null; // PRD v2.27
  requesterPhone: string | null; // PQ11: Admin hubungi peminta
  cancelReason: string | null;
  cancelRequestReason: string | null;
  cancelRequestedAt: string | null;
  cancelledAt: string | null;
  sections: BookingSectionDetail[];
};

// FR3.5. Staff pemilik dan Admin sahaja. Selain itu null (halaman papar tiada akses).
export async function getBookingDetail(user: Profile, reservationId: string): Promise<BookingDetail | null> {
  // RLS: hanya pemilik dan Admin dapat baris. Semakan peranan diulang sebagai lapisan kedua.
  const detail = await getSupabaseBookingDetail(reservationId);
  return detail && (isAdminRole(user.role) || detail.requesterId === user.id) ? detail : null;
}

export function buildBookingDetail(reservation: Reservation, snapshot: Snapshot): BookingDetail {
  const { sections, items } = snapshot;
  const requester = profileSummary(reservation.requester_id, snapshot);

  return {
    id: reservation.id,
    reference: reservation.reference_number,
    title: reservation.title,
    purpose: reservation.purpose,
    refreshmentProvider: reservation.refreshment_provider,
    startAt: reservation.start_at,
    endAt: reservation.end_at,
    status: reservation.status,
    createdAt: reservation.created_at,
    requesterId: reservation.requester_id,
    requesterName: requester.name,
    requesterDepartment: requester.department,
    requesterPosition: requester.position,
    requesterPhone: requester.phone,
    cancelReason: reservation.cancel_reason,
    cancelRequestReason: reservation.cancel_request_reason,
    cancelRequestedAt: reservation.cancel_requested_at,
    cancelledAt: reservation.cancelled_at,
    sections: sections
      .filter((section) => section.reservation_id === reservation.id)
      .sort((a, b) => sectionOrder(a.section_type) - sectionOrder(b.section_type))
      .map((section) => ({
        id: section.id,
        type: section.section_type,
        status: section.status,
        decidedByName: section.decided_by ? profileSummary(section.decided_by, snapshot).name : null,
        decidedAt: section.decided_at,
        rejectionReason: section.rejection_reason,
        autoRejected: section.auto_rejected,
        items: items
          .filter((item) => item.reservation_id === reservation.id && item.resource_type === section.section_type)
          .map((item) => ({
            id: item.id,
            resourceId: item.room_id ?? item.equipment_id,
            label: itemLabel(item, snapshot),
            quantity: item.quantity,
            returnStatus: item.return_status,
            returnedAt: item.returned_at,
          })),
      })),
  };
}

// PRD v2.24 (FR3.10): Staff pemilik boleh ubah tempahan selagi Admin belum membuat keputusan
// pada mana-mana bahagian, tempahan belum bermula dan tiada permohonan batal. Server semak semula.
export function isEditableBooking(booking: BookingDetail, user: Profile, now: Date): boolean {
  return (
    user.role === "staff" &&
    booking.requesterId === user.id &&
    booking.status === "pending" &&
    booking.cancelRequestedAt === null &&
    new Date(booking.startAt) > now &&
    booking.sections.every((section) => section.status === "pending")
  );
}

export function isActiveBooking(status: BookingStatus): boolean {
  return ACTIVE_BOOKING_STATUSES.some((active) => active === status);
}

// Bahagian bilik dipapar dahulu, kemudian equipment
function sectionOrder(type: ResourceType): number {
  return type === "room" ? 0 : 1;
}
