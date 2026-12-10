# Jana fail HTML Mermaid untuk rajah Chapter 4
import pathlib

OUT = pathlib.Path(__file__).parent

DIAGRAMS = {
    "fig03_domain_class": """
classDiagram
  direction LR
  class User {
    email
    fullName
    department
    phone
    role
    language
    theme
  }
  class Reservation {
    referenceNumber
    title
    purpose
    refreshmentProvider
    startAt
    endAt
    status
    cancelReason
    cancelRequestReason
  }
  class ReservationItem {
    resourceType
    quantity
    returnStatus
    returnedAt
  }
  class ApprovalSection {
    sectionType
    status
    rejectionReason
    decidedAt
  }
  class Room {
    code
    name
    capacity
    floor
    location
    facilities
    status
  }
  class Equipment {
    name
    totalUnits
    specs
    status
  }
  class WaitingList {
    resourceType
    desiredStartAt
    desiredEndAt
    desiredQuantity
    status
    expiresAt
  }
  class Notification {
    type
    title
    message
    isRead
  }
  User "1" -- "0..*" Reservation : makes
  Reservation "1" *-- "1..*" ReservationItem : contains
  Reservation "1" *-- "1..2" ApprovalSection : requires
  ReservationItem "0..*" --> "0..1" Room : refers to
  ReservationItem "0..*" --> "0..1" Equipment : refers to
  User "1" -- "0..*" WaitingList : joins
  WaitingList "0..*" --> "0..1" Room : waits for
  WaitingList "0..*" --> "0..1" Equipment : waits for
  User "1" -- "0..*" Notification : receives
""",
    "fig07_design_class": """
classDiagram
  direction LR
  class User {
    -id: UUID
    -email: String
    -fullName: String
    -department: String
    -phone: String
    -role: Role
    -language: Language
    -theme: Theme
    +signIn(email, password) ActionResult
    +signOut() void
    +updateProfile(input) ActionResult
    +setLanguage(language) ActionResult
    +setThemePreference(theme) ActionResult
  }
  class Reservation {
    -id: UUID
    -referenceNumber: String
    -title: String
    -purpose: String
    -refreshmentProvider: String
    -startAt: DateTime
    -endAt: DateTime
    -batchId: UUID
    -status: ReservationStatus
    -cancelReason: String
    -cancelRequestReason: String
    -cancelledAt: DateTime
    +submitBooking(request) ActionResult
    +submitBookingBatch(request) ActionResult
    +cancelBooking(id, reason) ActionResult
    +requestCancellation(id, reason) ActionResult
    +adminCancel(id, reason) ActionResult
    +recalculateStatus() ReservationStatus
  }
  class ReservationItem {
    -id: UUID
    -resourceType: ResourceType
    -quantity: Integer
    -returnStatus: String
    -returnedAt: DateTime
    +confirmReturn(itemId) ActionResult
  }
  class ApprovalSection {
    -id: UUID
    -sectionType: SectionType
    -status: ApprovalStatus
    -rejectionReason: String
    -decidedAt: DateTime
    +decideSection(id, decision, reason) ActionResult
  }
  class Room {
    -id: UUID
    -code: String
    -name: String
    -capacity: Integer
    -floor: Integer
    -location: String
    -facilities: String[]
    -status: ResourceStatus
    +checkRoomConflict(start, end) Boolean
    +saveResource(form) ActionResult
    +deactivateResource(id) ActionResult
  }
  class Equipment {
    -id: UUID
    -name: String
    -totalUnits: Integer
    -specs: String
    -status: ResourceStatus
    +checkEquipmentAvailable(start, end) Integer
    +saveResource(form) ActionResult
    +deactivateResource(id) ActionResult
  }
  class WaitingList {
    -id: UUID
    -resourceType: ResourceType
    -desiredStartAt: DateTime
    -desiredEndAt: DateTime
    -desiredQuantity: Integer
    -status: WaitingStatus
    -expiresAt: DateTime
    +joinWaitingList(request) ActionResult
    +waitingListAction(id, action) ActionResult
    +processWaitingList() void
  }
  class Notification {
    -id: UUID
    -type: NotificationType
    -title: String
    -message: String
    -isRead: Boolean
    +markNotifications(ids) ActionResult
  }
  User "1" -- "0..*" Reservation : makes
  Reservation "1" *-- "1..*" ReservationItem : contains
  Reservation "1" *-- "1..2" ApprovalSection : requires
  ReservationItem "0..*" --> "0..1" Room : refers to
  ReservationItem "0..*" --> "0..1" Equipment : refers to
  User "1" -- "0..*" WaitingList : joins
  WaitingList "0..*" --> "0..1" Room : waits for
  WaitingList "0..*" --> "0..1" Equipment : waits for
  User "1" -- "0..*" Notification : receives
""",
    "fig04_conceptual": """
erDiagram
  PROFILES ||--o{ RESERVATIONS : makes
  RESERVATIONS ||--|{ RESERVATION_ITEMS : contains
  RESERVATIONS ||--|{ APPROVAL_SECTIONS : "is approved through"
  ROOMS ||--o{ RESERVATION_ITEMS : "is reserved in"
  EQUIPMENTS ||--o{ RESERVATION_ITEMS : "is reserved in"
  PROFILES ||--o{ WAITING_LIST : joins
  ROOMS ||--o{ WAITING_LIST : "is awaited in"
  EQUIPMENTS ||--o{ WAITING_LIST : "is awaited in"
  PROFILES ||--o{ NOTIFICATIONS : receives
  RESERVATIONS ||--o{ NOTIFICATIONS : "is referred to by"
""",
    "fig05_logical": """
erDiagram
  PROFILES {
    uuid id PK
    text email UK
    text full_name
    text department
    text phone
    text language
    text theme
    text role
    timestamptz created_at
  }
  ROOMS {
    uuid id PK
    text code UK
    text name
    int capacity
    int floor
    text location
    text_array facilities
    text image_url
    text status
  }
  EQUIPMENTS {
    uuid id PK
    text name
    int total_units
    text specs
    text image_url
    text status
  }
  RESERVATIONS {
    uuid id PK
    text reference_number UK
    uuid requester_id FK
    text title
    text purpose
    text refreshment_provider
    timestamptz start_at
    timestamptz end_at
    uuid batch_id
    text status
    text cancel_reason
    text cancel_request_reason
    timestamptz cancel_requested_at
    timestamptz cancelled_at
    uuid cancelled_by FK
    timestamptz created_at
  }
  RESERVATION_ITEMS {
    uuid id PK
    uuid reservation_id FK
    text resource_type
    uuid room_id FK
    uuid equipment_id FK
    int quantity
    text return_status
    timestamptz returned_at
    uuid returned_confirmed_by FK
  }
  APPROVAL_SECTIONS {
    uuid id PK
    uuid reservation_id FK
    text section_type
    text status
    uuid decided_by FK
    timestamptz decided_at
    text rejection_reason
  }
  WAITING_LIST {
    uuid id PK
    uuid user_id FK
    text resource_type
    uuid room_id FK
    uuid equipment_id FK
    timestamptz desired_start_at
    timestamptz desired_end_at
    int desired_quantity
    text status
    timestamptz notified_at
    timestamptz expires_at
  }
  NOTIFICATIONS {
    uuid id PK
    uuid recipient_id FK
    text type
    uuid reservation_id FK
    uuid waiting_list_id FK
    text title_en
    text message_en
    boolean is_read
    timestamptz created_at
  }
  PROFILES ||--o{ RESERVATIONS : makes
  RESERVATIONS ||--|{ RESERVATION_ITEMS : contains
  RESERVATIONS ||--|{ APPROVAL_SECTIONS : has
  ROOMS ||--o{ RESERVATION_ITEMS : "reserved in"
  EQUIPMENTS ||--o{ RESERVATION_ITEMS : "reserved in"
  PROFILES ||--o{ WAITING_LIST : joins
  ROOMS ||--o{ WAITING_LIST : awaited
  EQUIPMENTS ||--o{ WAITING_LIST : awaited
  PROFILES ||--o{ NOTIFICATIONS : receives
  RESERVATIONS ||--o{ NOTIFICATIONS : about
""",
    "fig16_architecture": """
flowchart TB
  subgraph CLIENT["Client"]
    direction LR
    U1["Staff<br/>(desktop or mobile browser)"]
    U2["Admin<br/>(desktop or mobile browser)"]
  end
  subgraph VERCEL["Vercel (hosting)"]
    direction LR
    PX["Proxy<br/>refreshes the user session"]
    PG["Pages<br/>React Server Components<br/>next-intl (BM / EN), next-themes"]
    SA["Server Actions<br/>session and role check, Zod validation"]
    PX --> PG --> SA
  end
  subgraph SUPA["Supabase"]
    direction LR
    AU["Supabase Auth<br/>email and password,<br/>@rac.gov.my hook"]
    DB[("PostgreSQL<br/>9 tables, row level security,<br/>database functions and triggers")]
    AU --- DB
  end
  GH["GitHub<br/>source code repository"]
  U1 -- HTTPS --> PX
  U2 -- HTTPS --> PX
  PG -- "read (RLS)" --> DB
  SA -- "sign in / sign out" --> AU
  SA -- "RPC and queries" --> DB
  GH -- "push triggers deployment" --> VERCEL
""",
}

TEMPLATE = """<!DOCTYPE html><html><head><meta charset="utf-8">
<style>body{margin:0;background:#fff;font-family:Arial,Helvetica,sans-serif}#d{display:inline-block;padding:24px}</style>
</head>
<body><div id="d"><pre class="mermaid">%s</pre></div>
<script type="module">
import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";
import elkLayouts from "https://cdn.jsdelivr.net/npm/@mermaid-js/layout-elk@0/dist/mermaid-layout-elk.esm.min.mjs";
mermaid.registerLayoutLoaders(elkLayouts);
mermaid.initialize({startOnLoad:false, theme:'base', layout:'elk', fontFamily:'Arial, Helvetica, sans-serif',
  themeVariables:{primaryColor:'#ffffff',primaryBorderColor:'#222222',primaryTextColor:'#111111',lineColor:'#333333',
  secondaryColor:'#f4f4f4',tertiaryColor:'#fafafa',fontSize:'15px',clusterBkg:'#f7f7f7',clusterBorder:'#888888'},
  er:{useMaxWidth:false}, class:{useMaxWidth:false}, flowchart:{useMaxWidth:false, curve:'basis'}});
mermaid.run().then(()=>{for(const g of document.querySelectorAll('#d svg')){const vb=g.viewBox.baseVal;g.style.maxWidth='none';g.setAttribute('width',vb.width);g.setAttribute('height',vb.height);}document.body.dataset.done='1'}).catch(e=>{document.body.dataset.done='err:'+e.message});
</script></body></html>"""

for name, src in DIAGRAMS.items():
    (OUT / f"{name}.html").write_text(TEMPLATE % src.strip(), encoding="utf-8")
print("ok", list(DIAGRAMS))
