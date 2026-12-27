// Nilai tetap daripada PRD.md. Jangan ubah tanpa kemas kini PRD.

export const ALLOWED_EMAIL_DOMAIN = "@rac.gov.my"; // BR1

// PRD Section 4 dan v2.25: tiga aktor. Admin Bilik (Bahagian Pentadbiran) dan Admin IT (Unit IT).
export const ROLES = ["staff", "room_admin", "it_admin"] as const;
export type Role = (typeof ROLES)[number];
export const ADMIN_ROLES = ["room_admin", "it_admin"] as const satisfies readonly Role[];
export type AdminRole = (typeof ADMIN_ROLES)[number];

export function isAdminRole(role: Role): role is AdminRole {
  return ADMIN_ROLES.some((adminRole) => adminRole === role);
}

// Jenis resource yang diurus oleh setiap Admin (kelulusan bahagian, Manage Resources). Staff: null.
export function managedResourceType(role: Role): "room" | "equipment" | null {
  if (role === "room_admin") return "room";
  if (role === "it_admin") return "equipment";
  return null;
}

export const LOCALES = ["ms", "en"] as const; // FR12.1
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ms";
export const LOCALE_COOKIE = "locale";
export const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365; // umur cookie pilihan bahasa
export const SIDEBAR_COOKIE = "sidebar_collapsed"; // pilihan paparan sahaja, bukan data pengguna

export const THEMES = ["light", "dark"] as const; // FR12.4
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "light";

export const RESOURCE_STATUSES = ["active", "maintenance", "damaged", "inactive"] as const; // BR6
export type ResourceStatus = (typeof RESOURCE_STATUSES)[number];

// FR8.6 (PRD v2.26): status jadual penyelenggaraan
export const MAINTENANCE_STATUSES = ["scheduled", "in_progress", "completed", "cancelled"] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];
export const MAINTENANCE_REASON_MAX = 500; // sama dengan semakan di database

export const BOOKING_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "completed",
] as const; // PRD Section 9
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

// Status yang memegang slot (BR4, BR5)
export const ACTIVE_BOOKING_STATUSES = [
  "pending",
  "approved",
] as const satisfies readonly BookingStatus[];

export const APPROVAL_SECTION_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApprovalSectionStatus = (typeof APPROVAL_SECTION_STATUSES)[number];

export const WAITING_LIST_STATUSES = [
  "waiting",
  "notified",
  "claimed",
  "expired",
  "left",
] as const; // BR10
export type WaitingListStatus = (typeof WAITING_LIST_STATUSES)[number];

// FR7.2 - enam jenis sahaja
export const NOTIFICATION_TYPES = [
  "booking_submitted",
  "booking_approved",
  "booking_rejected",
  "booking_cancelled",
  "cancel_request",
  "waiting_list_available",
  "booking_updated", // PRD v2.24: Staff ubah tempahan pending, kepada Admin
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const BOOKING_MIN_MINUTES = 30; // BR2
export const BOOKING_MAX_MINUTES = 8 * 60; // BR2
export const TIME_STEP_MINUTES = 30; // FR3.1
export const MAX_BOOKING_DATES = 10; // FR3.8
// FR3.9: pihak yang sediakan makan / minum untuk tempahan bilik (pilihan)
export const REFRESHMENT_PROVIDERS = [
  "admin_unit",
  "finance_unit",
  "property_unit",
  "development_unit",
  "meeting_secretariat",
] as const;
export type RefreshmentProvider = (typeof REFRESHMENT_PROVIDERS)[number];
export const ROOM_PAX_OPTIONS = [8, 10, 12, 20, 30, 50] as const; // FR4.5 tapis kapasiti minimum
export const DIRECT_CANCEL_THRESHOLD_MINUTES = 24 * 60; // BR9 (PRD v2.27)
export const WAITING_LIST_CLAIM_MINUTES = 2 * 60; // BR10

export const CALENDAR_START_HOUR = 8; // FR6.1 (PRD v2.22)
export const CALENDAR_END_HOUR = 17; // FR6.1 (PRD v2.22)

export const MAX_IMAGE_BYTES = 1024 * 1024; // FR8.2
export const RESOURCE_IMAGE_BUCKET = "resource-images";
