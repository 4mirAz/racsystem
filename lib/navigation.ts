import {
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Hourglass,
  type LucideIcon,
  Settings2,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";

import { ADMIN_ROLES, isAdminRole, type Role, ROLES } from "@/lib/constants";
import type messages from "@/messages/ms.json";

type NavLabelKey = keyof (typeof messages)["nav"];

export type NavItem = {
  href: string;
  labelKey: NavLabelKey;
  icon: LucideIcon;
  roles: readonly Role[];
  section: "main" | "account";
  // Dipaparkan terus dalam bottom nav mobile (maksimum 4 + butang Lagi)
  mobilePrimaryFor: readonly Role[];
  // Badge kiraan dalam sidebar (DESIGN_SYSTEM Seksyen 18): tindakan yang menunggu pengguna itu
  badge?: NavBadgeKey;
};

export type NavBadgeKey = "pendingApprovals" | "waitingOffers";

// Laluan dan akses ikut ARCHITECTURE.md Section 5. Susunan ikut kekerapan guna;
// "account" (Notifikasi, Profil) diletak di bawah sidebar.
export const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/reports",
    labelKey: "dashboard",
    icon: BarChart3,
    roles: ADMIN_ROLES,
    section: "main",
    mobilePrimaryFor: ADMIN_ROLES,
  },
  {
    href: "/admin/approvals",
    labelKey: "approvals",
    icon: ClipboardCheck,
    roles: ADMIN_ROLES,
    section: "main",
    mobilePrimaryFor: ADMIN_ROLES,
    badge: "pendingApprovals",
  },
  {
    href: "/calendar",
    labelKey: "calendar",
    icon: CalendarDays,
    roles: ROLES,
    section: "main",
    mobilePrimaryFor: ROLES,
  },
  {
    href: "/admin/resources",
    labelKey: "manageResources",
    icon: Settings2,
    roles: ADMIN_ROLES,
    section: "main",
    mobilePrimaryFor: ADMIN_ROLES,
  },
  {
    // FR8.6 (PRD v2.26): jadual penyelenggaraan, ikut jenis resource Admin
    href: "/admin/maintenance",
    labelKey: "maintenance",
    icon: Wrench,
    roles: ADMIN_ROLES,
    section: "main",
    mobilePrimaryFor: [],
  },
  {
    // FR13 (PRD v2.20): nyahaktif pengguna yang berhenti dan lihat sejarah
    href: "/admin/users",
    labelKey: "manageUsers",
    icon: Users,
    // PRD v2.25: Admin IT sahaja
    roles: ["it_admin"],
    section: "main",
    mobilePrimaryFor: [],
  },
  {
    href: "/bookings",
    labelKey: "myBookings",
    icon: ClipboardList,
    roles: ["staff"],
    section: "main",
    mobilePrimaryFor: ["staff"],
  },
  {
    href: "/resources",
    labelKey: "resources",
    icon: Boxes,
    roles: ["staff"],
    section: "main",
    mobilePrimaryFor: ["staff"],
  },
  {
    href: "/waiting-list",
    labelKey: "waitingList",
    icon: Hourglass,
    roles: ["staff"],
    section: "main",
    mobilePrimaryFor: ["staff"],
    badge: "waitingOffers",
  },
  {
    href: "/notifications",
    labelKey: "notifications",
    icon: Bell,
    roles: ROLES,
    section: "account",
    mobilePrimaryFor: [],
  },
  {
    href: "/profile",
    labelKey: "profile",
    icon: UserRound,
    roles: ROLES,
    section: "account",
    mobilePrimaryFor: [],
  },
];

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

// FR1.5 (PRD v2.6, v2.25): kedua-dua Admin ke Laporan, Staff ke Kalendar
export function homePathFor(role: Role): string {
  return isAdminRole(role) ? "/reports" : "/calendar";
}
