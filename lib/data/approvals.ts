import "server-only";

import {
  type BookingDetail,
  buildBookingDetail,
  isActiveBooking,
} from "./bookings";
import { equipmentLabel } from "./lookups";
import { loadSnapshot } from "./snapshot";

// UC09. Dipanggil hanya selepas semakan peranan admin di halaman / Server Action.
// RLS memberi Admin semua baris.

// FR9.1: tempahan yang masih ada bahagian pending, paling lama dahulu
export async function listPendingApprovals(): Promise<BookingDetail[]> {
  const snapshot = await loadSnapshot();
  const { reservations, sections } = snapshot;
  const pendingIds = new Set(
    sections
      .filter((section) => section.status === "pending")
      .map((section) => section.reservation_id),
  );
  return reservations
    .filter(
      (reservation) =>
        isActiveBooking(reservation.status) && pendingIds.has(reservation.id),
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((reservation) => buildBookingDetail(reservation, snapshot));
}

// FR9.2: permohonan batal kurang 24 jam yang belum disahkan
export async function listCancellationRequests(): Promise<BookingDetail[]> {
  const snapshot = await loadSnapshot();
  return snapshot.reservations
    .filter(
      (reservation) =>
        reservation.cancel_request_reason &&
        isActiveBooking(reservation.status),
    )
    .sort((a, b) =>
      (a.cancel_requested_at ?? "").localeCompare(b.cancel_requested_at ?? ""),
    )
    .map((reservation) => buildBookingDetail(reservation, snapshot));
}

export type ReturnGroup = {
  booking: BookingDetail;
  items: { itemId: string; equipmentName: string; quantity: number }[];
  dueAt: string;
  isLate: boolean;
};

// FR9.3: equipment diluluskan yang belum dipulangkan, dikumpul ikut tempahan. Lewat = masa tamat sudah lepas.
export async function listReturnGroups(now: Date): Promise<ReturnGroup[]> {
  const snapshot = await loadSnapshot();
  const { reservations, items, sections } = snapshot;
  const groups = new Map<string, ReturnGroup>();

  items
    .filter(
      (item) =>
        item.resource_type === "equipment" && item.return_status === "pending",
    )
    .forEach((item) => {
      const reservation = reservations.find(
        (candidate) => candidate.id === item.reservation_id,
      );
      const section = sections.find(
        (candidate) =>
          candidate.reservation_id === item.reservation_id &&
          candidate.section_type === "equipment",
      );
      if (
        !reservation ||
        reservation.status === "cancelled" ||
        section?.status !== "approved"
      )
        return;
      const group = groups.get(reservation.id) ?? {
        booking: buildBookingDetail(reservation, snapshot),
        items: [],
        dueAt: reservation.end_at,
        isLate: new Date(reservation.end_at) < now,
      };
      group.items.push({
        itemId: item.id,
        equipmentName: equipmentLabel(item.equipment_id, snapshot),
        quantity: item.quantity,
      });
      groups.set(reservation.id, group);
    });

  return [...groups.values()].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}
