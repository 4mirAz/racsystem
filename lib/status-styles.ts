import type { BookingStatus, WaitingListStatus } from "@/lib/constants";
import type { ActiveBookingStatus } from "@/lib/types";

// DESIGN_SYSTEM Section 6. Satu sumber warna status untuk kalendar, My Bookings, Approvals dan Reports.

export const STATUS_BADGE_CLASSES: Record<BookingStatus | WaitingListStatus, string> = {
  pending: "border-status-pending/40 bg-status-pending/15 text-foreground",
  approved: "border-status-approved/40 bg-status-approved/15 text-status-approved",
  rejected: "border-status-rejected/40 bg-status-rejected/15 text-status-rejected",
  cancelled: "border-status-cancelled/40 bg-status-cancelled/15 text-status-cancelled",
  completed: "border-status-completed/40 bg-status-completed/15 text-status-completed",
  waiting: "border-status-waiting/40 bg-status-waiting/15 text-status-waiting",
  notified: "border-status-notified/40 bg-status-notified/15 text-foreground motion-safe:animate-pulse",
  claimed: "border-status-claimed/40 bg-status-claimed/15 text-status-claimed",
  expired: "border-status-expired/40 bg-status-expired/15 text-status-expired",
  left: "border-status-left/40 bg-status-left/10 text-status-left",
};

// Blok kalendar: latar lembut + garis kiri warna status. Teks kekal warna utama untuk kontras.
export const STATUS_BLOCK_CLASSES: Record<ActiveBookingStatus, string> = {
  pending: "border-l-status-pending bg-status-pending/15",
  approved: "border-l-status-approved bg-status-approved/15",
};

// Tempahan sendiri Staff (PRD v2.33, DESIGN_SYSTEM Seksyen 7): latar biru lembut token primary-soft,
// teks warna utama (kontras 14.6:1 cerah, 9.9:1 gelap). Status kekal pada garis kiri warna Seksyen 6.
export const OWN_BLOCK_CLASS = "bg-primary-soft text-foreground";
export const STATUS_BORDER_CLASSES: Record<ActiveBookingStatus, string> = {
  pending: "border-l-status-pending",
  approved: "border-l-status-approved",
};

// Titik kecil untuk paparan Month
export const STATUS_DOT_CLASSES: Record<ActiveBookingStatus, string> = {
  pending: "bg-status-pending",
  approved: "bg-status-approved",
};

// FR8.6 (PRD v2.26): blok tempoh penyelenggaraan guna token neutral sedia ada (status-expired)
export const MAINTENANCE_BLOCK_CLASS = "border-l-status-expired bg-status-expired/15";
export const MAINTENANCE_DOT_CLASS = "bg-status-expired";
