import type {
  ACTIVE_BOOKING_STATUSES,
  ApprovalSectionStatus,
  BookingStatus,
  NotificationType,
  RefreshmentProvider,
  WaitingListStatus,
  Locale,
  ResourceStatus,
  Role,
  Theme,
} from "@/lib/constants";

// Nama lajur ikut DATABASE.md (snake_case) supaya baris Supabase boleh guna terus.

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  department: string | null;
  position: string | null; // jawatan (PRD v2.27)
  phone: string | null;
  language: Locale;
  theme: Theme;
  role: Role;
};

export type ResourceType = "room" | "equipment";

export type Room = {
  id: string;
  code: string;
  name: string;
  capacity: number;
  floor: number;
  location: string | null;
  facilities: string[];
  image_url: string | null;
  status: ResourceStatus;
};

export type Equipment = {
  id: string;
  name: string;
  total_units: number;
  specs: string | null;
  image_url: string | null;
  status: ResourceStatus;
};

export type Reservation = {
  id: string;
  reference_number: string;
  requester_id: string;
  title: string;
  purpose: string | null;
  refreshment_provider: RefreshmentProvider | null; // FR3.9, tempahan bilik sahaja
  start_at: string;
  end_at: string;
  status: BookingStatus;
  cancel_reason: string | null;
  cancel_request_reason: string | null;
  cancel_requested_at: string | null;
  cancelled_at: string | null;
  created_at: string;
};

export type ApprovalSection = {
  id: string;
  reservation_id: string;
  section_type: ResourceType;
  status: ApprovalSectionStatus;
  decided_by: string | null;
  decided_at: string | null;
  rejection_reason: string | null;
  auto_rejected: boolean; // PRD v2.33: ditolak sistem kerana tamat tanpa keputusan Admin
  created_at: string;
};

export type ReservationItem = {
  id: string;
  reservation_id: string;
  resource_type: ResourceType;
  room_id: string | null;
  equipment_id: string | null;
  quantity: number;
  return_status: ReturnStatus;
  returned_at: string | null;
};

export type ReturnStatus = "not_required" | "pending" | "returned";

export type WaitingListEntry = {
  id: string;
  user_id: string;
  resource_type: ResourceType;
  room_id: string | null;
  equipment_id: string | null;
  desired_start_at: string;
  desired_end_at: string;
  desired_quantity: number;
  desired_title: string | null;
  status: WaitingListStatus;
  notified_at: string | null;
  expires_at: string | null;
  created_at: string;
};

export type AppNotification = {
  id: string;
  recipient_id: string;
  type: NotificationType;
  reservation_id: string | null;
  waiting_list_id: string | null;
  title_ms: string;
  title_en: string;
  message_ms: string;
  message_en: string;
  is_read: boolean;
  created_at: string;
};

export type ActivityLog = {
  id: string;
  actor_id: string;
  action: ActivityAction;
  reservation_id: string | null;
  created_at: string;
};

export type ActivityAction =
  | "booking_created"
  | "booking_conflict"
  | "section_approved"
  | "section_rejected"
  | "booking_cancelled"
  | "cancel_requested"
  | "return_confirmed";

// Rujukan resource dalam URL dan borang
export type ResourceRef = { type: ResourceType; id: string };

export type ActiveBookingStatus = (typeof ACTIVE_BOOKING_STATUSES)[number];

// details = null: Staff melihat tempahan orang lain, jadi tiada nama dan tajuk (PRD Section 4).
export type CalendarEvent = {
  key: string;
  resourceId: string; // bilik atau equipment blok ini, untuk paparan Semua bilik
  reservationId: string | null;
  startAt: string;
  endAt: string;
  status: ActiveBookingStatus;
  isMine: boolean;
  isMaintenance: boolean; // FR8.6 (PRD v2.26)
  quantity: number | null;
  details: {
    reference: string;
    title: string;
    requesterName: string;
    department: string | null;
  } | null;
};

export type EquipmentAvailability = {
  equipmentId: string;
  totalUnits: number;
  remainingUnits: number;
};

export type AvailabilityResult = {
  roomAvailable: boolean | null; // null jika tiada bilik dipilih
  equipment: EquipmentAvailability[];
};
