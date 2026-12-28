"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";

import { SidebarBody, SidebarBrand } from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import type { SidebarStatus } from "@/lib/data/sidebar-status";
import type { Profile } from "@/lib/types";

const DESKTOP_QUERY = "(min-width: 64rem)"; // lg: sidebar desktop mengambil alih

type DrawerContextValue = { isOpen: boolean; open: () => void };
const DrawerContext = createContext<DrawerContextValue | null>(null);

export function useMobileDrawer(): DrawerContextValue {
  const value = useContext(DrawerContext);
  if (!value) throw new Error("useMobileDrawer mesti dalam MobileDrawerProvider");
  return value;
}

type MobileDrawerProviderProps = {
  user: Profile;
  statusPromise: Promise<SidebarStatus | null>;
  children: ReactNode;
};

// Drawer mobile (bawah lg), DESIGN_SYSTEM Seksyen 18: isi yang sama dengan sidebar desktop dalam panel navy dari kiri.
// Dialog base-ui beri focus trap, Escape, klik overlay untuk tutup dan kunci tatal.
export function MobileDrawerProvider({ user, statusPromise, children }: MobileDrawerProviderProps) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  const isDesktop = useIsDesktop();
  // Jika skrin dibesarkan ke desktop semasa drawer terbuka, ia ditutup (sidebar desktop dipaparkan)
  const isDrawerOpen = isOpen && !isDesktop;

  // Pautan dalam drawer membawa ke halaman lain: tutup drawer bila pautan diklik
  function closeOnLink(event: MouseEvent<HTMLElement>) {
    if (event.target instanceof Element && event.target.closest("a[href]")) setIsOpen(false);
  }

  return (
    <DrawerContext.Provider value={{ isOpen: isDrawerOpen, open: () => setIsOpen(true) }}>
      {children}
      <Dialog open={isDrawerOpen} onOpenChange={setIsOpen}>
        <DialogPortal>
          <DialogOverlay className="bg-sidebar-to/45 duration-300" />
          <DialogPrimitive.Popup
            data-state="expanded"
            onClick={closeOnLink}
            className="sb-root sb-glass dark fixed inset-y-3 left-3 z-50 flex w-[min(320px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[28px] text-sidebar-text outline-none transition-transform duration-[400ms] ease-(--sidebar-ease) data-[ending-style]:-translate-x-[calc(100%+1rem)] data-[starting-style]:-translate-x-[calc(100%+1rem)]"
          >
            <DialogTitle className="sr-only">{t("nav.label")}</DialogTitle>
            <div className="flex h-[76px] shrink-0 items-center gap-2 px-4">
              <SidebarBrand role={user.role} />
              <DialogClose
                render={
                  <button
                    type="button"
                    aria-label={t("sidebar.closeMenu")}
                    className="sb-focus grid size-11 shrink-0 place-items-center rounded-full text-sidebar-text outline-none transition-colors hover:bg-white/10"
                  />
                }
              >
                <X aria-hidden className="size-5" />
              </DialogClose>
            </div>
            <SidebarBody
              user={user}
              statusPromise={statusPromise}
              isCollapsed={false}
              pillId="drawer-pill"
              menuSide="top"
            />
          </DialogPrimitive.Popup>
        </DialogPortal>
      </Dialog>
    </DrawerContext.Provider>
  );
}

// Butang menu di topbar (mobile dan tablet bawah lg)
export function MobileMenuButton() {
  const t = useTranslations("sidebar");
  const { isOpen, open } = useMobileDrawer();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={open}
      aria-label={t("openMenu")}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      className="size-11 lg:hidden"
    >
      <Menu aria-hidden className="size-5" />
    </Button>
  );
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(DESKTOP_QUERY);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}
