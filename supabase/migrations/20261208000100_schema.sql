-- Fasa 1: skema asas ikut DATABASE.md v2.0 (Section 2 hingga 10 dan 12).
-- Semua masa timestamptz UTC. Tiada table users tambahan, tiada kelulusan akaun, tiada it_admin.

-- ---------------------------------------------------------------------------
-- Bantuan: kemas kini updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (Section 2). Dicipta oleh trigger handle_new_user sahaja.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique
    constraint profiles_email_rac check (email ~ '^[^@\s]+@rac\.gov\.my$'),
  full_name text not null
    constraint profiles_full_name_min check (char_length(btrim(full_name)) >= 2),
  department text,
  phone text,
  language text not null default 'ms'
    constraint profiles_language_check check (language in ('ms', 'en')),
  theme text not null default 'light'
    constraint profiles_theme_check check (theme in ('light', 'dark')),
  role text not null default 'staff'
    constraint profiles_role_check check (role in ('staff', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- rooms (Section 3). Padam = status inactive.
-- ---------------------------------------------------------------------------
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  capacity int not null constraint rooms_capacity_positive check (capacity > 0),
  floor int not null constraint rooms_floor_range check (floor between 1 and 4),
  location text,
  facilities text[] not null default '{}',
  image_url text,
  status text not null default 'active'
    constraint rooms_status_check check (status in ('active', 'maintenance', 'damaged', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger rooms_set_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- equipments (Section 4). Baki tidak disimpan, dikira oleh check_equipment_available.
-- ---------------------------------------------------------------------------
create table public.equipments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  total_units int not null constraint equipments_total_units_positive check (total_units > 0),
  specs text,
  image_url text,
  status text not null default 'active'
    constraint equipments_status_check check (status in ('active', 'maintenance', 'damaged', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger equipments_set_updated_at
  before update on public.equipments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- reservations (Section 5)
-- ---------------------------------------------------------------------------
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reference_number text not null unique
    constraint reservations_reference_format check (reference_number ~ '^RAC-[0-9]{4}-[0-9]{4,}$'),
  requester_id uuid not null references public.profiles (id),
  title text not null constraint reservations_title_not_blank check (btrim(title) <> ''),
  purpose text,
  -- PRD FR3.9. Null jika tempahan tiada bilik (disemak di Server Action, item dalam table lain).
  refreshment_provider text
    constraint reservations_refreshment_provider_check check (
      refreshment_provider in (
        'admin_unit', 'finance_unit', 'property_unit', 'development_unit', 'meeting_secretariat'
      )
    ),
  start_at timestamptz not null,
  end_at timestamptz not null,
  batch_id uuid,
  status text not null default 'pending'
    constraint reservations_status_check check (
      status in ('pending', 'approved', 'rejected', 'cancelled', 'completed')
    ),
  cancel_reason text,
  cancel_request_reason text,
  cancel_requested_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- BR2: tamat selepas mula, tempoh 30 minit hingga 8 jam
  constraint reservations_time_order check (end_at > start_at),
  constraint reservations_duration check (
    end_at - start_at between interval '30 minutes' and interval '8 hours'
  ),
  -- Untuk ukur FYP: tempahan batal mesti ada masa batal
  constraint reservations_cancelled_at check (status <> 'cancelled' or cancelled_at is not null),
  -- BR9: mohon batal mesti ada sebab
  constraint reservations_cancel_request_reason check (
    cancel_requested_at is null
    or (cancel_request_reason is not null and btrim(cancel_request_reason) <> '')
  )
);

create trigger reservations_set_updated_at
  before update on public.reservations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- approval_sections (Section 6). Satu bilik + satu equipment paling banyak.
-- ---------------------------------------------------------------------------
create table public.approval_sections (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  section_type text not null
    constraint approval_sections_type_check check (section_type in ('room', 'equipment')),
  status text not null default 'pending'
    constraint approval_sections_status_check check (status in ('pending', 'approved', 'rejected')),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  rejection_reason text,
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint approval_sections_unique_type unique (reservation_id, section_type),
  -- BR8: tolak wajib ada sebab, disemak juga di database
  constraint approval_sections_rejection_reason check (
    status <> 'rejected' or (rejection_reason is not null and btrim(rejection_reason) <> '')
  ),
  -- Keputusan mesti ada masa, untuk Average Approval Time
  constraint approval_sections_decided check (
    status = 'pending' or (decided_at is not null and decided_by is not null)
  )
);

create trigger approval_sections_set_updated_at
  before update on public.approval_sections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- reservation_items (Section 7)
-- ---------------------------------------------------------------------------
create table public.reservation_items (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations (id) on delete cascade,
  resource_type text not null
    constraint reservation_items_type_check check (resource_type in ('room', 'equipment')),
  room_id uuid references public.rooms (id),
  equipment_id uuid references public.equipments (id),
  quantity int not null default 1,
  return_status text not null default 'not_required'
    constraint reservation_items_return_status_check check (
      return_status in ('not_required', 'pending', 'returned')
    ),
  returned_at timestamptz,
  returned_confirmed_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  -- Bilik: tiada equipment_id, kuantiti 1, tiada proses pulangan
  -- Equipment: tiada room_id, kuantiti sekurang-kurangnya 1
  constraint reservation_items_resource_shape check (
    (
      resource_type = 'room'
      and room_id is not null
      and equipment_id is null
      and quantity = 1
      and return_status = 'not_required'
    )
    or (
      resource_type = 'equipment'
      and equipment_id is not null
      and room_id is null
      and quantity >= 1
    )
  ),
  constraint reservation_items_returned check (
    return_status <> 'returned' or (returned_at is not null and returned_confirmed_by is not null)
  ),
  -- Satu jenis equipment sekali sahaja dalam satu tempahan
  constraint reservation_items_unique_equipment unique (reservation_id, equipment_id)
);

-- BR3: paling banyak 1 bilik bagi setiap tempahan
create unique index reservation_items_one_room
  on public.reservation_items (reservation_id)
  where resource_type = 'room';

-- ---------------------------------------------------------------------------
-- waiting_list (Section 8)
-- ---------------------------------------------------------------------------
create table public.waiting_list (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  resource_type text not null
    constraint waiting_list_type_check check (resource_type in ('room', 'equipment')),
  room_id uuid references public.rooms (id),
  equipment_id uuid references public.equipments (id),
  desired_start_at timestamptz not null,
  desired_end_at timestamptz not null,
  desired_quantity int not null default 1
    constraint waiting_list_quantity_positive check (desired_quantity >= 1),
  desired_title text,
  status text not null default 'waiting'
    constraint waiting_list_status_check check (
      status in ('waiting', 'notified', 'claimed', 'expired', 'left')
    ),
  notified_at timestamptz,
  expires_at timestamptz,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint waiting_list_time_order check (desired_end_at > desired_start_at),
  constraint waiting_list_resource_shape check (
    (resource_type = 'room' and room_id is not null and equipment_id is null and desired_quantity = 1)
    or (resource_type = 'equipment' and equipment_id is not null and room_id is null)
  ),
  constraint waiting_list_notified check (
    status <> 'notified' or (notified_at is not null and expires_at is not null)
  )
);

-- Pengguna sama tidak boleh sertai slot sama dua kali selagi waiting atau notified
create unique index waiting_list_one_active_entry
  on public.waiting_list (
    user_id, resource_type, coalesce(room_id, equipment_id), desired_start_at, desired_end_at
  )
  where status in ('waiting', 'notified');

create trigger waiting_list_set_updated_at
  before update on public.waiting_list
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- notifications (Section 9). Dalam sistem sahaja, 6 jenis.
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type text not null
    constraint notifications_type_check check (
      type in (
        'booking_submitted',
        'booking_approved',
        'booking_rejected',
        'booking_cancelled',
        'cancel_request',
        'waiting_list_available'
      )
    ),
  reservation_id uuid references public.reservations (id) on delete cascade,
  waiting_list_id uuid references public.waiting_list (id) on delete cascade,
  title_ms text not null,
  title_en text not null,
  message_ms text not null,
  message_en text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- activity_logs (Section 10). Direkod sahaja, tidak dipaparkan (PRD v2.7 FR9.8).
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references public.profiles (id),
  action text not null,
  reservation_id uuid references public.reservations (id) on delete set null,
  section_id uuid references public.approval_sections (id) on delete set null,
  waiting_list_id uuid references public.waiting_list (id) on delete set null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Index (Section 12)
-- ---------------------------------------------------------------------------
create index reservations_requester_created_idx on public.reservations (requester_id, created_at);
create index reservations_time_status_idx on public.reservations (start_at, end_at, status);
create index reservations_batch_idx on public.reservations (batch_id) where batch_id is not null;
create index reservation_items_room_idx on public.reservation_items (room_id);
create index reservation_items_equipment_idx on public.reservation_items (equipment_id);
create index reservation_items_reservation_idx on public.reservation_items (reservation_id);
create index approval_sections_reservation_idx on public.approval_sections (reservation_id);
create index waiting_list_user_status_idx on public.waiting_list (user_id, status);
create index waiting_list_queue_idx
  on public.waiting_list (room_id, equipment_id, status, created_at);
create index notifications_recipient_idx
  on public.notifications (recipient_id, is_read, created_at);
create index activity_logs_reservation_idx on public.activity_logs (reservation_id, created_at);
create index rooms_status_idx on public.rooms (status);
create index equipments_status_idx on public.equipments (status);
