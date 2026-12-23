import "server-only";

import { z } from "zod";

import { isAdminRole, type Locale, NOTIFICATION_TYPES, type NotificationType, type Role } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { AppNotification, Profile } from "@/lib/types";

export const NOTIFICATIONS_PAGE_SIZE = 20;

export type NotificationRow = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  href: string;
};

type NotificationPage = { rows: NotificationRow[]; pageCount: number; page: number };

const NOTIFICATION_COLUMNS =
  "id, recipient_id, type, reservation_id, waiting_list_id, title_ms, title_en, message_ms, message_en, is_read, created_at";

const notificationRowSchema = z.object({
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
  created_at: z.string(),
});

// FR7.3: penerima sahaja, terbaru dahulu. RLS hanya pulangkan notifikasi sendiri.
export async function listNotifications(
  user: Profile,
  locale: Locale,
  options: { page?: number; limit?: number } = {},
): Promise<NotificationPage> {
  const limit = options.limit ?? NOTIFICATIONS_PAGE_SIZE;
  const requestedPage = Math.max(1, options.page ?? 1);
  return loadNotificationPage(user, locale, requestedPage, limit);
}

export async function countUnreadNotifications(user: Profile): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", user.id)
    .eq("is_read", false);
  if (error) {
    throw new Error(`Failed to count notifications: ${error.code}`);
  }
  return count ?? 0;
}

async function loadNotificationPage(
  user: Profile,
  locale: Locale,
  requestedPage: number,
  limit: number,
): Promise<NotificationPage> {
  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", user.id);
  if (countError) {
    throw new Error(`Failed to count notifications: ${countError.code}`);
  }
  const pageCount = Math.max(1, Math.ceil((count ?? 0) / limit));
  const page = Math.min(requestedPage, pageCount);

  const { data, error } = await supabase
    .from("notifications")
    .select(NOTIFICATION_COLUMNS)
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .range((page - 1) * limit, page * limit - 1);
  if (error) {
    throw new Error(`Failed to load notifications: ${error.code}`);
  }
  return {
    rows: z
      .array(notificationRowSchema)
      .parse(data)
      .map((notification) => toRow(notification, user, locale)),
    pageCount,
    page,
  };
}

function toRow(notification: AppNotification, user: Profile, locale: Locale): NotificationRow {
  return {
    id: notification.id,
    type: notification.type,
    title: locale === "en" ? notification.title_en : notification.title_ms,
    message: locale === "en" ? notification.message_en : notification.message_ms,
    isRead: notification.is_read,
    createdAt: new Date(notification.created_at).toISOString(),
    href: notificationHref(notification.type, notification.reservation_id, user.role),
  };
}

// Klik notifikasi (dan pautan dalam emel, PRD v2.23) buka tempahan atau waiting list berkaitan (FR7.3)
export function notificationHref(type: NotificationType, reservationId: string | null, role: Role): string {
  if (type === "waiting_list_available") return "/waiting-list";
  if (isAdminRole(role) && type === "cancel_request") return "/admin/approvals?type=cancellation";
  if (isAdminRole(role) && (type === "booking_submitted" || type === "booking_updated")) return "/admin/approvals";
  return reservationId ? `/bookings/${reservationId}` : "/notifications";
}
