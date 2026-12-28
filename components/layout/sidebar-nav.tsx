"use client";

import { CalendarDays, ChevronLeft, Plus } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactElement, type ReactNode, Suspense, use, useId, useState, useSyncExternalStore } from "react";

import { BrandLogo } from "@/components/layout/brand";
import { UserMenu } from "@/components/layout/user-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { isAdminRole, type Role, SIDEBAR_COOKIE } from "@/lib/constants";
import type { SidebarStatus } from "@/lib/data/sidebar-status";
import {
  homePathFor,
  isActivePath,
  type NavBadgeKey,
  type NavItem,
  navItemsFor,
} from "@/lib/navigation";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const WIDE_QUERY = "(min-width: 80rem)"; // sama dengan media query .rac-sidebar dalam globals.css
const PILL_TRANSITION = { duration: 0.25, ease: [0.32, 0.72, 0, 1] } as const;

// Cookie "1" = collapsed, "0" = expanded, tiada = ikut lebar skrin
export type SidebarPreference = "collapsed" | "expanded" | "auto";

type SidebarNavProps = {
  user: Profile;
  preference: SidebarPreference;
  statusPromise: Promise<SidebarStatus | null>;
};

// Sidebar desktop (lg ke atas), DESIGN_SYSTEM Seksyen 18. Lebar dan pudar label dipacu CSS (data-state),
// jadi render server sudah betul. JS hanya perlu tahu keadaan untuk tooltip dan aria-expanded.
export function SidebarNav({ user, preference: initialPreference, statusPromise }: SidebarNavProps) {
  const t = useTranslations();
  const [preference, setPreference] = useState(initialPreference);
  const isWide = useIsWide();
  const isCollapsed = preference === "collapsed" || (preference === "auto" && !isWide);

  function toggle() {
    const next = isCollapsed ? "expanded" : "collapsed";
    setPreference(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next === "collapsed" ? "1" : "0"}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
  }

  const toggleLabel = isCollapsed ? t("nav.expand") : t("nav.collapse");

  return (
    <div className="sticky top-0 z-50 hidden h-dvh shrink-0 self-start py-4 pl-4 lg:block">
      <div className="relative h-full w-fit">
        {/* "dark": titik status dan tooltip dalam sidebar guna token Dark Mode supaya jelas atas navy */}
        <aside
          data-state={preference}
          className="sb-root sb-glass rac-sidebar dark relative flex h-full flex-col overflow-hidden text-sidebar-text"
        >
          <div className="flex h-[76px] shrink-0 items-center px-4">
            <SidebarBrand role={user.role} />
          </div>

          <SidebarBody user={user} statusPromise={statusPromise} isCollapsed={isCollapsed} pillId="sidebar-pill" />
        </aside>

        {/* Di luar aside (overflow-hidden) supaya bulatan boleh duduk di tepi panel */}
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                onClick={toggle}
                aria-expanded={!isCollapsed}
                aria-label={toggleLabel}
                className="absolute top-[26px] -right-3.5 z-10 grid size-7 place-items-center rounded-full border border-white/20 bg-sidebar-from text-sidebar-text shadow-md outline-none transition-colors hover:bg-white hover:text-sidebar-to focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rac-accent"
              />
            }
          >
            <ChevronLeft
              aria-hidden
              className={cn(
                "size-4 transition-transform duration-[400ms] ease-(--sidebar-ease)",
                isCollapsed && "rotate-180",
              )}
            />
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            {toggleLabel}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

// Logo dan nama sistem. Collapsed: huruf RAC dalam bulatan. Expanded: logo penuh atas plat putih (logo tidak diubah).
export function SidebarBrand({ role }: { role: Role }) {
  const t = useTranslations();
  return (
    <Link
      href={homePathFor(role)}
      aria-label={t("header.home")}
      className="sb-focus relative flex h-11 min-w-0 flex-1 items-center rounded-full outline-none"
    >
      <span
        aria-hidden
        className="sb-hide absolute left-0 grid size-11 place-items-center rounded-full bg-white text-[13px] font-extrabold tracking-tight text-sidebar-from shadow-sm"
      >
        {t("app.mark")}
      </span>
      <span
        aria-hidden
        className="sb-reveal absolute left-0 flex h-11 items-center rounded-full bg-white px-3.5 shadow-sm"
      >
        <BrandLogo height={22} />
      </span>
      <span className="sb-reveal ml-[122px] line-clamp-2 text-[13px] leading-tight font-semibold text-sidebar-text">
        {t("app.name")}
      </span>
    </Link>
  );
}

type SidebarBodyProps = {
  user: Profile;
  statusPromise: Promise<SidebarStatus | null>;
  isCollapsed: boolean;
  // layoutId pill unik bagi setiap tempat (sidebar desktop, drawer mobile)
  pillId: string;
  menuSide?: "right" | "top";
};

// Isi sidebar yang dikongsi oleh sidebar desktop dan drawer mobile: menu, Status Hari Ini, kad dan profil
export function SidebarBody({ user, statusPromise, isCollapsed, pillId, menuSide = "right" }: SidebarBodyProps) {
  const t = useTranslations();
  const pathname = usePathname();
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const items = navItemsFor(user.role);
  // Laluan paling panjang yang sepadan, supaya hanya satu menu aktif
  const activeHref =
    items
      .filter((item) => isActivePath(pathname, item.href))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
  const listProps = {
    pathname,
    pillHref: hoveredHref ?? activeHref,
    pillId,
    isCollapsed,
    statusPromise,
    onHover: setHoveredHref,
  };

  return (
    <>
      <nav
        aria-label={t("nav.label")}
        onMouseLeave={() => setHoveredHref(null)}
        className="sb-scroll flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 pt-1 pb-7"
      >
        <NavList items={items.filter((item) => item.section === "main")} {...listProps} />
        <div className="mx-3 my-3 h-px shrink-0 bg-white/10" aria-hidden />
        <NavList items={items.filter((item) => item.section === "account")} {...listProps} />
        <Suspense fallback={null}>
          <StatusSection
            statusPromise={statusPromise}
            isAdmin={isAdminRole(user.role)}
            isCollapsed={isCollapsed}
          />
        </Suspense>
      </nav>

      <div className="shrink-0 px-4 pt-2 pb-4">
        {isAdminRole(user.role) ? (
          <Suspense fallback={<AdminCard status={null} isCollapsed={isCollapsed} />}>
            <AdminCardLoader statusPromise={statusPromise} isCollapsed={isCollapsed} />
          </Suspense>
        ) : (
          <StaffCard isCollapsed={isCollapsed} />
        )}
        <div className="mt-3">
          <UserMenu
            variant="sidebar"
            fullName={user.full_name}
            email={user.email}
            role={user.role}
            isCollapsed={isCollapsed}
            menuSide={menuSide}
          />
        </div>
      </div>
    </>
  );
}

function useIsWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true, // server: andaian desktop lebar; CSS tetap betul untuk semua lebar
  );
}

type NavListProps = {
  items: NavItem[];
  pathname: string;
  pillHref: string | null;
  pillId: string;
  isCollapsed: boolean;
  statusPromise: Promise<SidebarStatus | null>;
  onHover: (href: string | null) => void;
};

function NavList({ items, pathname, pillHref, pillId, isCollapsed, statusPromise, onHover }: NavListProps) {
  const t = useTranslations("nav");

  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const isActive = isActivePath(pathname, item.href);
        const hasPill = pillHref === item.href;
        const Icon = item.icon;
        const label = t(item.labelKey);
        return (
          <li key={item.href}>
            <WithTooltip label={label} isEnabled={isCollapsed}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onMouseEnter={() => onHover(item.href)}
                onFocus={() => onHover(item.href)}
                onBlur={() => onHover(null)}
                className={cn(
                  "group/item sb-focus relative flex h-11 items-center rounded-full text-sm whitespace-nowrap outline-none transition-colors duration-200",
                  hasPill ? "text-sidebar-to" : "text-sidebar-muted",
                  isActive ? "font-semibold" : "font-medium",
                )}
              >
                {hasPill && (
                  <motion.span
                    layoutId={pillId}
                    transition={PILL_TRANSITION}
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-white shadow-[0_6px_16px_-6px_rgb(0_0_0/0.4)]"
                  />
                )}
                <span className="relative grid size-11 shrink-0 place-items-center">
                  <Icon
                    aria-hidden
                    className="size-[18px] transition-transform duration-200 group-hover/item:scale-110"
                  />
                  {item.badge && (
                    <Suspense fallback={null}>
                      <NavBadge statusPromise={statusPromise} badge={item.badge} placement="dot" />
                    </Suspense>
                  )}
                </span>
                <span className="sb-reveal relative min-w-0 flex-1 truncate pr-2">{label}</span>
                {item.badge && (
                  <Suspense fallback={null}>
                    <NavBadge statusPromise={statusPromise} badge={item.badge} placement="pill" />
                  </Suspense>
                )}
              </Link>
            </WithTooltip>
          </li>
        );
      })}
    </ul>
  );
}

// Tooltip sentiasa dibalut (disabled bila expanded) supaya pautan tidak dipasang semula semasa togol
function WithTooltip({
  label,
  isEnabled,
  children,
}: {
  label: string;
  isEnabled: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip disabled={!isEnabled}>
      <TooltipTrigger render={children} />
      <TooltipContent side="right" sideOffset={18}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function NavBadge({
  statusPromise,
  badge,
  placement,
}: {
  statusPromise: Promise<SidebarStatus | null>;
  badge: NavBadgeKey;
  placement: "dot" | "pill";
}) {
  const t = useTranslations("sidebar");
  const count = use(statusPromise)?.[badge] ?? 0;
  if (count === 0) return null; // Seksyen 18: badge disembunyikan bila 0

  if (placement === "dot") {
    return (
      <span
        aria-hidden
        className="sb-hide absolute top-1.5 right-1.5 size-2.5 rounded-full bg-rac-accent ring-2 ring-sidebar-to"
      />
    );
  }
  return (
    <span className="sb-reveal relative mr-2 min-w-6 rounded-full bg-rac-accent px-2 py-0.5 text-center text-xs font-bold text-rac-accent-foreground tabular-nums">
      <span aria-hidden>{count}</span>
      <span className="sr-only">{t("badge", { count })}</span>
    </span>
  );
}

type StatusItem = { key: string; label: string; value: string; href: string; dotClass: string };

function StatusSection({
  statusPromise,
  isAdmin,
  isCollapsed,
}: {
  statusPromise: Promise<SidebarStatus | null>;
  isAdmin: boolean;
  isCollapsed: boolean;
}) {
  const t = useTranslations("sidebar");
  const titleId = useId();
  const status = use(statusPromise);
  if (!status) return null;

  const roomsFree: StatusItem = {
    key: "rooms",
    label: t("roomsFree"),
    value: `${status.roomsFree}/${status.roomsTotal}`,
    href: isAdmin ? "/calendar" : "/resources",
    dotClass: "bg-success",
  };
  // Titik ikut makna token: ambar = menunggu, hijau = tersedia, biru = maklumat
  const items: StatusItem[] = isAdmin
    ? [
        {
          key: "pending",
          label: t("pendingApprovals"),
          value: String(status.pendingApprovals ?? 0),
          href: "/admin/approvals",
          dotClass: "bg-warning",
        },
        roomsFree,
        {
          key: "today",
          label: t("todayBookings"),
          value: String(status.todayBookings),
          href: "/calendar",
          dotClass: "bg-primary",
        },
      ]
    : [
        roomsFree,
        {
          key: "today",
          label: t("myTodayBookings"),
          value: String(status.todayBookings),
          href: "/bookings",
          dotClass: "bg-primary",
        },
        {
          key: "offers",
          label: t("waitingOffers"),
          value: String(status.waitingOffers ?? 0),
          href: "/waiting-list",
          dotClass: "bg-warning",
        },
      ];

  return (
    <section aria-labelledby={titleId} className="mt-5">
      <h2
        id={titleId}
        data-sidebar-status
        className="sb-reveal px-3 pb-1.5 text-xs font-semibold tracking-[0.12em] whitespace-nowrap text-sidebar-muted uppercase"
      >
        {t("statusTitle")}
      </h2>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const text = t("statusItem", { label: item.label, count: item.value });
          return (
            <li key={item.key}>
              <WithTooltip label={text} isEnabled={isCollapsed}>
                <Link
                  href={item.href}
                  className="sb-focus flex h-11 items-center rounded-full text-[13px] lg:h-9 lg:pointer-coarse:h-11 whitespace-nowrap text-sidebar-text outline-none transition-colors hover:bg-white/10"
                >
                  <span className="grid w-11 shrink-0 place-items-center" aria-hidden>
                    <span className={cn("size-2 rounded-full", item.dotClass)} />
                  </span>
                  <span className="sb-reveal min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="sb-reveal pr-3 pl-2 text-xs font-semibold tabular-nums">{item.value}</span>
                </Link>
              </WithTooltip>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function StaffCard({ isCollapsed }: { isCollapsed: boolean }) {
  const t = useTranslations("sidebar");
  return (
    <ActionCard
      title={t("ctaStaffTitle")}
      body={<p className="mt-0.5 text-xs leading-snug text-sidebar-muted">{t("ctaStaffText")}</p>}
      href="/resources"
      icon={<Plus aria-hidden className="size-[18px]" />}
      buttonLabel={t("ctaStaffButton")}
      isCollapsed={isCollapsed}
    />
  );
}

function AdminCardLoader({
  statusPromise,
  isCollapsed,
}: {
  statusPromise: Promise<SidebarStatus | null>;
  isCollapsed: boolean;
}) {
  return <AdminCard status={use(statusPromise)} isCollapsed={isCollapsed} />;
}

// Admin tidak menempah (AGENTS Seksyen 4), jadi kad Admin buka Kalendar dan tunjuk bilik yang sedang digunakan
function AdminCard({ status, isCollapsed }: { status: SidebarStatus | null; isCollapsed: boolean }) {
  const t = useTranslations("sidebar");
  const percent =
    status && status.roomsTotal > 0 ? Math.round((status.roomsInUse / status.roomsTotal) * 100) : 0;
  return (
    <ActionCard
      title={t("ctaAdminTitle")}
      body={
        status && (
          <>
            <p className="mt-0.5 text-xs text-sidebar-muted">
              {t("ctaAdminText", { inUse: status.roomsInUse, total: status.roomsTotal })}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
              <div className="h-full rounded-full bg-rac-accent" style={{ width: `${percent}%` }} />
            </div>
          </>
        )
      }
      href="/calendar"
      icon={<CalendarDays aria-hidden className="size-[18px]" />}
      buttonLabel={t("ctaAdminButton")}
      isCollapsed={isCollapsed}
    />
  );
}

// Expanded: kad dengan tajuk, teks dan butang oren. Collapsed: butang jadi bulatan 44px di kolum ikon yang sama.
function ActionCard({
  title,
  body,
  href,
  icon,
  buttonLabel,
  isCollapsed,
}: {
  title: string;
  body: ReactNode;
  href: string;
  icon: ReactNode;
  buttonLabel: string;
  isCollapsed: boolean;
}) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="sb-reveal pointer-events-none absolute -inset-2 rounded-[22px] border border-white/10 bg-white/[0.06]"
      />
      <div className="sb-collapse">
        <div className="min-h-0 overflow-hidden" aria-hidden={isCollapsed || undefined}>
          <div className="sb-reveal relative px-2 pt-1 pb-3">
            <p className="text-sm font-semibold whitespace-nowrap text-sidebar-text">{title}</p>
            {body}
          </div>
        </div>
      </div>
      <WithTooltip label={buttonLabel} isEnabled={isCollapsed}>
        <Link
          href={href}
          className="sb-focus relative flex h-11 items-center rounded-full bg-rac-accent text-sm font-semibold whitespace-nowrap text-rac-accent-foreground shadow-lg shadow-rac-accent/25 outline-none transition-[filter] hover:brightness-105"
        >
          <span className="grid size-11 shrink-0 place-items-center">{icon}</span>
          <span className="sb-reveal truncate pr-4">{buttonLabel}</span>
        </Link>
      </WithTooltip>
    </div>
  );
}
