import "server-only";

import { z } from "zod";

import { ROLES, type Role } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

// FR13 (PRD v2.20): data Urus Pengguna untuk Admin. RLS profiles dan activity_logs
// hanya benarkan Admin baca semua, jadi fungsi ini selamat walaupun dipanggil tanpa semakan halaman.

export const USERS_PAGE_SIZE = 20;
export const ACTIVITY_LIMIT = 50;

export const USER_STATUS_FILTERS = ["active", "inactive"] as const;
export type UserStatusFilter = (typeof USER_STATUS_FILTERS)[number];

export type UserListRow = {
  id: string;
  email: string;
  fullName: string;
  department: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
  deactivatedAt: string | null;
};

export type UserDetail = UserListRow & {
  position: string | null;
  phone: string | null;
  deactivationReason: string | null;
  deactivatedByName: string | null;
};

export type UserActivityRow = {
  id: string;
  action: string;
  createdAt: string;
  actorName: string | null;
  reservationId: string | null;
  reference: string | null;
  reason: string | null;
};

const LIST_COLUMNS = "id, email, full_name, department, role, is_active, created_at, deactivated_at";

const listRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  full_name: z.string(),
  department: z.string().nullable(),
  role: z.enum(ROLES),
  is_active: z.boolean(),
  created_at: z.string(),
  deactivated_at: z.string().nullable(),
});

const detailSchema = listRowSchema.extend({
  position: z.string().nullable(),
  phone: z.string().nullable(),
  deactivation_reason: z.string().nullable(),
  deactivated_by: z.string().nullable(),
});

const activitySchema = z.object({
  id: z.string(),
  action: z.string(),
  created_at: z.string(),
  actor_id: z.string(),
  reservation_id: z.string().nullable(),
  details: z.record(z.string(), z.unknown()).nullable(),
  actor: z.object({ full_name: z.string() }).nullable(),
  reservation: z.object({ reference_number: z.string() }).nullable(),
});

const iso = (value: string) => new Date(value).toISOString();

function toListRow(row: z.infer<typeof listRowSchema>): UserListRow {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    department: row.department,
    role: row.role,
    isActive: row.is_active,
    createdAt: iso(row.created_at),
    deactivatedAt: row.deactivated_at ? iso(row.deactivated_at) : null,
  };
}

// FR13.1: senarai semua pengguna dengan tab status dan carian nama / emel / bahagian.
export async function listUsers(filters: { status: UserStatusFilter | null; query: string; page: number }) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select(LIST_COLUMNS).order("full_name");
  if (error) {
    throw new Error(`Failed to load users: ${error.code}`);
  }

  const allRows = z.array(listRowSchema).parse(data).map(toListRow);
  const query = filters.query.trim().toLowerCase();
  const matching = allRows.filter(
    (row) =>
      !query ||
      row.fullName.toLowerCase().includes(query) ||
      row.email.toLowerCase().includes(query) ||
      (row.department ?? "").toLowerCase().includes(query),
  );
  const rows = matching.filter(
    (row) => !filters.status || row.isActive === (filters.status === "active"),
  );

  const pageCount = Math.max(1, Math.ceil(rows.length / USERS_PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page), pageCount);
  return {
    rows: rows.slice((page - 1) * USERS_PAGE_SIZE, page * USERS_PAGE_SIZE),
    total: rows.length,
    page,
    pageCount,
    counts: {
      all: matching.length,
      active: matching.filter((row) => row.isActive).length,
      inactive: matching.filter((row) => !row.isActive).length,
    },
  };
}

export async function getUserDetail(userId: string): Promise<UserDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(`${LIST_COLUMNS}, position, phone, deactivation_reason, deactivated_by`)
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(`Failed to load user: ${error.code}`);
  }
  if (!data) return null;

  const row = detailSchema.parse(data);
  // Nama Admin yang nyahaktif: query berasingan kerana PostgREST tidak embed FK profiles ke profiles sendiri
  let deactivatedByName: string | null = null;
  if (row.deactivated_by) {
    const { data: admin } = await supabase.from("profiles").select("full_name").eq("id", row.deactivated_by).maybeSingle();
    deactivatedByName = z.object({ full_name: z.string() }).nullable().parse(admin)?.full_name ?? null;
  }
  return {
    ...toListRow(row),
    position: row.position,
    phone: row.phone,
    deactivationReason: row.deactivation_reason,
    deactivatedByName,
  };
}

const ACTIVITY_COLUMNS =
  "id, action, created_at, actor_id, reservation_id, details, actor:profiles!activity_logs_actor_id_fkey(full_name), reservation:reservations(reference_number)";

// FR13.3: log aktiviti pengguna = tindakan oleh pengguna itu, tindakan Admin ke atas akaunnya,
// dan tindakan orang lain pada tempahannya (lulus, tolak, batal, pulang). Terbaru dahulu.
export async function listUserActivity(userId: string, reservationIds: string[]): Promise<UserActivityRow[]> {
  const supabase = await createClient();
  const recentIds = reservationIds.slice(0, 100);
  const [byUser, onBookings] = await Promise.all([
    supabase
      .from("activity_logs")
      .select(ACTIVITY_COLUMNS)
      .or(`actor_id.eq.${userId},target_user_id.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(ACTIVITY_LIMIT),
    recentIds.length === 0
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("activity_logs")
          .select(ACTIVITY_COLUMNS)
          .in("reservation_id", recentIds)
          .neq("actor_id", userId)
          .order("created_at", { ascending: false })
          .limit(ACTIVITY_LIMIT),
  ]);
  if (byUser.error || onBookings.error) {
    throw new Error(`Failed to load activity: ${(byUser.error ?? onBookings.error)?.code}`);
  }

  const rows = z.array(activitySchema).parse([...(byUser.data ?? []), ...(onBookings.data ?? [])]);
  const unique = new Map(rows.map((row) => [row.id, row]));
  return [...unique.values()]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, ACTIVITY_LIMIT)
    .map((row) => ({
      id: row.id,
      action: row.action,
      createdAt: iso(row.created_at),
      actorName: row.actor?.full_name ?? null,
      reservationId: row.reservation_id,
      reference: row.reservation?.reference_number ?? null,
      reason: typeof row.details?.reason === "string" ? row.details.reason : null,
    }));
}
