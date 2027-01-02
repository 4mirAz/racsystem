import "server-only";

import { cache } from "react";
import { z } from "zod";

import {
  APPROVAL_SECTION_STATUSES,
  BOOKING_STATUSES,
  NOTIFICATION_TYPES,
  REFRESHMENT_PROVIDERS,
  WAITING_LIST_STATUSES,
} from "@/lib/constants";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityAction,
  ActivityLog,
  AppNotification,
  ApprovalSection,
  Equipment,
  Reservation,
  ReservationItem,
  Room,
  WaitingListEntry,
} from "@/lib/types";

import { listAllResources } from "./resources";

// Data tempahan untuk logik kelulusan, laporan dan waiting list.
// RLS menentukan baris yang dipulangkan: Admin dapat semua, Staff dapat miliknya sahaja.
// Muat sekali bagi setiap request (React cache).

export type ProfileName = {
  id: string;
  full_name: string;
  department: string | null;
  position: string | null;
  phone: string | null;
};

export type Snapshot = {
  reservations: Reservation[];
  sections: ApprovalSection[];
  items: ReservationItem[];
  waitingList: WaitingListEntry[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  rooms: Room[];
  equipments: Equipment[];
  profiles: ProfileName[];
};

export type ResourceLookup = Pick<Snapshot, "rooms" | "equipments">;

export const loadSnapshot = cache(async (): Promise<Snapshot> => {
  const { rooms, equipments } = await listAllResources();
  return loadSupabaseSnapshot(rooms, equipments);
});

// ---------------------------------------------------------------------------

// Postgres pulangkan "+00:00". Tukar ke ISO "Z" supaya perbandingan rentetan konsisten.
const instant = z.string().transform((value) => new Date(value).toISOString());
const optionalInstant = instant.nullable();
const resourceType = z.enum(["room", "equipment"]);

const reservationSchema = z.object({
  id: z.string(),
  reference_number: z.string(),
  requester_id: z.string(),
  title: z.string(),
  purpose: z.string().nullable(),
  refreshment_provider: z.enum(REFRESHMENT_PROVIDERS).nullable(),
  start_at: instant,
  end_at: instant,
  status: z.enum(BOOKING_STATUSES),
  cancel_reason: z.string().nullable(),
  cancel_request_reason: z.string().nullable(),
  cancel_requested_at: optionalInstant,
  cancelled_at: optionalInstant,
  created_at: instant,
});

const sectionSchema = z.object({
  id: z.string(),
  reservation_id: z.string(),
  section_type: resourceType,
  status: z.enum(APPROVAL_SECTION_STATUSES),
  decided_by: z.string().nullable(),
  decided_at: optionalInstant,
  rejection_reason: z.string().nullable(),
  auto_rejected: z.boolean(),
  created_at: instant,
});

const itemSchema = z.object({
  id: z.string(),
  reservation_id: z.string(),
  resource_type: resourceType,
  room_id: z.string().nullable(),
  equipment_id: z.string().nullable(),
  quantity: z.number(),
  return_status: z.enum(["not_required", "pending", "returned"]),
  returned_at: optionalInstant,
});

const waitingSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  resource_type: resourceType,
  room_id: z.string().nullable(),
  equipment_id: z.string().nullable(),
  desired_start_at: instant,
  desired_end_at: instant,
  desired_quantity: z.number(),
  desired_title: z.string().nullable(),
  status: z.enum(WAITING_LIST_STATUSES),
  notified_at: optionalInstant,
  expires_at: optionalInstant,
  created_at: instant,
});

const notificationSchema = z.object({
  id: z.string(),
  recipient_id: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  reservation_id: z.string().nullable(),
  waiting_list_id: z.string().nullable(),
  title_ms: z.string(),
  title_en: z.string(),
  message_ms: z.string(),
  message_en: z.string(),
  is_read: z.boolean(),
  created_at: instant,
});

const ACTIVITY_ACTIONS = [
  "booking_created",
  "booking_conflict",
  "section_approved",
  "section_rejected",
  "booking_cancelled",
  "cancel_requested",
  "return_confirmed",
] as const satisfies readonly ActivityAction[];

const activitySchema = z.object({
  id: z.string(),
  actor_id: z.string(),
  action: z.enum(ACTIVITY_ACTIONS),
  reservation_id: z.string().nullable(),
  created_at: instant,
});

const profileSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  department: z.string().nullable(),
  position: z.string().nullable(),
  phone: z.string().nullable(),
});

async function loadSupabaseSnapshot(rooms: Room[], equipments: Equipment[]): Promise<Snapshot> {
  const supabase = await createClient();
  // Semua baris, berperingkat 1,000 (had PostgREST), ikut id menaik
  const all = (table: string, columns: string, actions?: readonly string[]) =>
    fetchAllRows((afterId, limit) => {
      let query = supabase.from(table).select(columns).order("id").limit(limit);
      if (actions) query = query.in("action", [...actions]);
      return afterId ? query.gt("id", afterId) : query;
    });
  const [reservations, sections, items, waitingList, notifications, activityLogs, profiles] = await Promise.all([
    all("reservations", Object.keys(reservationSchema.shape).join(", ")),
    all("approval_sections", Object.keys(sectionSchema.shape).join(", ")),
    all("reservation_items", Object.keys(itemSchema.shape).join(", ")),
    all("waiting_list", Object.keys(waitingSchema.shape).join(", ")),
    all("notifications", Object.keys(notificationSchema.shape).join(", ")),
    all("activity_logs", Object.keys(activitySchema.shape).join(", "), ACTIVITY_ACTIONS),
    all("profiles", Object.keys(profileSchema.shape).join(", ")),
  ]);
  const failed = [reservations, sections, items, waitingList, notifications, activityLogs, profiles].find(
    (result) => result.error,
  );
  if (failed?.error) {
    throw new Error(`Failed to load booking data: ${failed.error.code}`);
  }

  return {
    reservations: z.array(reservationSchema).parse(reservations.data),
    sections: z.array(sectionSchema).parse(sections.data),
    items: z.array(itemSchema).parse(items.data),
    waitingList: z.array(waitingSchema).parse(waitingList.data),
    notifications: z.array(notificationSchema).parse(notifications.data),
    activityLogs: z.array(activitySchema).parse(activityLogs.data),
    profiles: z.array(profileSchema).parse(profiles.data),
    rooms,
    equipments,
  };
}
