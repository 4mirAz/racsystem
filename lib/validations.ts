import { z } from "zod";

import {
  ALLOWED_EMAIL_DOMAIN,
  BOOKING_MAX_MINUTES,
  BOOKING_MIN_MINUTES,
  CALENDAR_END_HOUR,
  CALENDAR_START_HOUR,
  LOCALES,
  MAINTENANCE_REASON_MAX,
  MAX_BOOKING_DATES,
  REFRESHMENT_PROVIDERS,
  RESOURCE_STATUSES,
  THEMES,
  TIME_STEP_MINUTES,
} from "@/lib/constants";
import { isLocalDate, localToInstant, toLocalDate } from "@/lib/datetime";

// Dikongsi oleh borang (klien) dan Server Action (server). Server sentiasa validasi semula.

// BR1: hanya emel @rac.gov.my. Huruf besar kecil diabaikan, mesti ada satu @ sahaja.
export function isRacEmail(email: string | null | undefined): boolean {
  const normalized = email?.trim().toLowerCase() ?? "";
  const localPart = normalized.slice(0, -ALLOWED_EMAIL_DOMAIN.length);
  return (
    normalized.endsWith(ALLOWED_EMAIL_DOMAIN) &&
    localPart.length > 0 &&
    !localPart.includes("@") &&
    !/\s/.test(localPart)
  );
}

export const TITLE_MAX_LENGTH = 150;
export const PURPOSE_MAX_LENGTH = 1000;
export const MAX_EQUIPMENT_LINES = 20;

const minutesOfDay = z
  .number()
  .int()
  .min(0)
  .max(24 * 60)
  .refine((value) => value % TIME_STEP_MINUTES === 0);

export const bookingRequestSchema = z.object({
  title: z.string().max(TITLE_MAX_LENGTH),
  purpose: z.string().max(PURPOSE_MAX_LENGTH),
  date: z.string().refine(isLocalDate),
  startMinutes: minutesOfDay,
  endMinutes: minutesOfDay,
  roomId: z.uuid().nullable(),
  refreshmentProvider: z.enum(REFRESHMENT_PROVIDERS).nullable().optional(), // FR3.9
  equipment: z
    .array(z.object({ equipmentId: z.uuid(), quantity: z.number().int().min(1).max(999) }))
    .max(MAX_EQUIPMENT_LINES),
});

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

// FR3.8: slot dan sumber yang sama untuk beberapa tarikh unik; setiap tarikh disemak sebagai tempahan biasa
export const batchBookingRequestSchema = bookingRequestSchema
  .omit({ date: true })
  .extend({ dates: z.array(z.string().refine(isLocalDate)).min(1).max(MAX_BOOKING_DATES) })
  .refine((request) => new Set(request.dates).size === request.dates.length);
export type BatchBookingRequest = z.infer<typeof batchBookingRequestSchema>;

// FR3.10 (PRD v2.24): ubah satu tempahan pending. Medan sama seperti tempahan baharu, satu tarikh sahaja.
export const bookingUpdateSchema = bookingRequestSchema.extend({ reservationId: z.uuid() });
export type BookingUpdateRequest = z.infer<typeof bookingUpdateSchema>;

export type BookingField = "title" | "date" | "time" | "resources";

export type BookingRuleError = { field: BookingField; messageKey: BookingErrorKey };

export type BookingErrorKey =
  | "titleRequired"
  | "datePast"
  | "startPast"
  | "endBeforeStart"
  | "outsideHours"
  | "durationTooShort"
  | "durationTooLong"
  | "resourceRequired";

// FR3.2: pulangkan ralat pertama sahaja supaya mesej ikut urutan PRD.
// Availability (UC04) disemak selepas ini.
export function checkBookingRules(request: BookingRequest, now: Date): BookingRuleError | null {
  if (request.title.trim().length === 0) {
    return { field: "title", messageKey: "titleRequired" };
  }

  if (request.date < toLocalDate(now)) {
    return { field: "date", messageKey: "datePast" };
  }
  if (localToInstant(request.date, request.startMinutes) <= now) {
    return { field: "time", messageKey: "startPast" };
  }

  const duration = request.endMinutes - request.startMinutes;
  if (duration <= 0) {
    return { field: "time", messageKey: "endBeforeStart" };
  }
  // FR6.1 (PRD v2.22): tempahan hanya dalam waktu pejabat 08:00 hingga 17:00
  if (request.startMinutes < CALENDAR_START_HOUR * 60 || request.endMinutes > CALENDAR_END_HOUR * 60) {
    return { field: "time", messageKey: "outsideHours" };
  }
  if (duration < BOOKING_MIN_MINUTES) {
    return { field: "time", messageKey: "durationTooShort" };
  }
  if (duration > BOOKING_MAX_MINUTES) {
    return { field: "time", messageKey: "durationTooLong" };
  }

  // BR3: paling banyak 1 bilik (roomId tunggal), sekurang-kurangnya 1 resource
  if (request.roomId === null && request.equipment.length === 0) {
    return { field: "resources", messageKey: "resourceRequired" };
  }

  return null;
}

// FR2.1: nama penuh min 2 aksara. Emel dan peranan tiada di sini kerana tidak boleh diubah.
// FR1.8 (PRD v2.19): pendaftaran sendiri. Kunci ralat dipadankan dengan register.errors.* dalam messages.
export const PASSWORD_MIN_LENGTH = 8;
// FR2.1 (PRD v2.27): telefon wajib (Admin hubungi peminta), jawatan wajib (profil dan daftar)
export const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{8,19}$/;
export const REGISTER_ERROR_KEYS = [
  "fullName",
  "email",
  "department",
  "position",
  "phone",
  "passwordShort",
  "passwordLong",
  "passwordMismatch",
  "emailTaken",
  "closed",
  "confirmRequired",
  "failed",
] as const;
export type RegisterErrorKey = (typeof REGISTER_ERROR_KEYS)[number];
export function isRegisterErrorKey(value: unknown): value is RegisterErrorKey {
  return REGISTER_ERROR_KEYS.some((key) => key === value);
}
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "fullName").max(100, "fullName"),
    email: z.string().trim().toLowerCase().max(254, "email").refine(isRacEmail, "email"),
    department: z.string().trim().max(100, "department"),
    position: z.string().trim().min(2, "position").max(100, "position"),
    phone: z.string().trim().regex(PHONE_PATTERN, "phone"),
    password: z.string().min(PASSWORD_MIN_LENGTH, "passwordShort").max(72, "passwordLong"),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "passwordMismatch",
    path: ["confirmPassword"],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

// FR1.9 (PRD v2.23): lupa kata laluan dan tetapkan kata laluan baharu
export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).refine(isRacEmail),
});
export const RESET_PASSWORD_ERROR_KEYS = [
  "passwordShort",
  "passwordLong",
  "passwordMismatch",
  "samePassword",
  "expired",
  "failed",
] as const;
export type ResetPasswordErrorKey = (typeof RESET_PASSWORD_ERROR_KEYS)[number];
export function isResetPasswordErrorKey(value: unknown): value is ResetPasswordErrorKey {
  return RESET_PASSWORD_ERROR_KEYS.some((key) => key === value);
}
export const resetPasswordSchema = z
  .object({
    password: z.string().min(PASSWORD_MIN_LENGTH, "passwordShort").max(72, "passwordLong"),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "passwordMismatch",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  department: z.string().trim().max(100),
  position: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(PHONE_PATTERN),
  language: z.enum(LOCALES),
  theme: z.enum(THEMES),
});
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

// FR8.2: nama wajib, kapasiti / jumlah unit integer lebih 0, status wajib
const resourceBase = {
  id: z.uuid().nullable(),
  name: z.string().trim().min(1).max(100),
  status: z.enum(RESOURCE_STATUSES),
};
export const resourceFormSchema = z.discriminatedUnion("type", [
  z.object({
    ...resourceBase,
    type: z.literal("room"),
    capacity: z.number().int().min(1).max(1000),
    floor: z.number().int().min(1).max(4),
    location: z.string().trim().max(100),
    facilities: z.array(z.string().trim().min(1).max(50)).max(20),
  }),
  z.object({
    ...resourceBase,
    type: z.literal("equipment"),
    totalUnits: z.number().int().min(1).max(1000),
    specs: z.string().trim().max(300),
  }),
]);
export type ResourceForm = z.infer<typeof resourceFormSchema>;

// ---------------------------------------------------------------------------
// Input Server Action aliran kerja (Fasa 3 dan 4).
// ---------------------------------------------------------------------------
const reasonText = z.string().trim().max(1000);

// FR9.1 / BR8: sebab wajib untuk tolak disemak dalam action dan di database
export const decideSectionSchema = z.object({
  sectionId: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: reasonText,
});

// BR9: batal, mohon batal, dan Admin sahkan batal
export const reservationReasonSchema = z.object({ reservationId: z.uuid(), reason: reasonText });

export const confirmReturnSchema = z.object({ itemId: z.uuid() });

// FR5.1: satu entri bagi setiap resource
export const waitingListJoinSchema = z.object({
  date: z.string().refine(isLocalDate),
  startMinutes: z.number().int().min(0).max(24 * 60),
  endMinutes: z.number().int().min(0).max(24 * 60),
  resources: z
    .array(z.object({ type: z.enum(["room", "equipment"]), id: z.uuid() }))
    .min(1)
    .max(MAX_EQUIPMENT_LINES + 1),
});

export const waitingListActionSchema = z.object({ entryId: z.uuid(), action: z.enum(["claim", "leave"]) });

// null = tandakan semua
export const markNotificationsSchema = z.object({ notificationId: z.uuid().nullable() });

export const deactivateResourceSchema = z.object({ type: z.enum(["room", "equipment"]), id: z.uuid() });

// FR13.2 (PRD v2.20): nyahaktif perlukan sebab; aktif semula tidak. Semakan sama dibuat di database.
export const USER_REASON_MAX = 1000; // sama dengan maxLength ActionDialog dan semakan di database
export const setUserActiveSchema = z.discriminatedUnion("active", [
  z.object({ userId: z.uuid(), active: z.literal(true) }),
  z.object({ userId: z.uuid(), active: z.literal(false), reason: z.string().trim().min(1).max(USER_REASON_MAX) }),
]);

// FR8.6 (PRD v2.26): jadual penyelenggaraan. Masa tempatan Malaysia, ditukar ke instant di server.
export const maintenanceFormSchema = z.object({
  resourceType: z.enum(["room", "equipment"]),
  resourceId: z.uuid(),
  startDate: z.string().refine(isLocalDate),
  startMinutes: z.number().int().min(0).max(24 * 60 - 1),
  endDate: z.string().refine(isLocalDate),
  endMinutes: z.number().int().min(0).max(24 * 60 - 1),
  reason: z.string().trim().min(1).max(MAINTENANCE_REASON_MAX),
});
export type MaintenanceFormInput = z.infer<typeof maintenanceFormSchema>;

export const endMaintenanceSchema = z.object({ maintenanceId: z.uuid() });
