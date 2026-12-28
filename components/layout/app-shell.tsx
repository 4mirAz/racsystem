import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AppHeader } from "@/components/layout/app-header";
import { MobileDrawerProvider } from "@/components/layout/mobile-drawer";
import { MobileNav } from "@/components/layout/mobile-nav";
import { MotionRoot } from "@/components/motion/motion-root";
import { type SidebarPreference, SidebarNav } from "@/components/layout/sidebar-nav";
import { SIDEBAR_COOKIE } from "@/lib/constants";
import { getSidebarStatus } from "@/lib/data/sidebar-status";
import type { Profile } from "@/lib/types";

type AppShellProps = {
  user: Profile;
  unreadCount: number;
  children: ReactNode;
};

export async function AppShell({ user, unreadCount, children }: AppShellProps) {
  const t = await getTranslations("common");
  const sidebarCookie = (await cookies()).get(SIDEBAR_COOKIE)?.value;
  const sidebarPreference: SidebarPreference =
    sidebarCookie === "1" ? "collapsed" : sidebarCookie === "0" ? "expanded" : "auto";
  // Tidak ditunggu: kiraan sidebar di-stream (Suspense) supaya halaman tidak menunggu
  const sidebarStatus = getSidebarStatus(user, new Date());

  return (
    // MotionRoot: Lenis, animasi masuk GSAP dan MotionConfig (DESIGN_SYSTEM Seksyen 17)
    <MotionRoot>
      {/* Drawer mobile kongsi isi sidebar; dibuka dari butang menu header dan butang Lagi bottom nav */}
      <MobileDrawerProvider user={user} statusPromise={sidebarStatus}>
        <div className="flex min-h-full flex-1 flex-col">
          <a
            href="#main-content"
            className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            {t("skipToContent")}
          </a>
          {/* Cetak / PDF (FR10.5): menu, header dan nav mobile tidak dicetak. "contents" kekalkan susun atur skrin. */}
          <div className="flex flex-1">
            <div className="contents print:hidden">
              <SidebarNav user={user} preference={sidebarPreference} statusPromise={sidebarStatus} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="contents print:hidden">
                <AppHeader user={user} unreadCount={unreadCount} />
              </div>
              <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 pb-20 outline-none lg:pb-0 print:pb-0">
                <div className="mx-auto w-full max-w-[1280px] p-4 md:p-6 print:max-w-none print:p-0">{children}</div>
              </main>
            </div>
          </div>
          <div className="contents print:hidden">
            <MobileNav role={user.role} />
          </div>
        </div>
      </MobileDrawerProvider>
    </MotionRoot>
  );
}
