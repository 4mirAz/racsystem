import { AppShell } from "@/components/layout/app-shell";
import { NoAccess } from "@/components/layout/no-access";
import { runMaintenance } from "@/lib/maintenance";
import { getUnreadNotificationCount, requireUser } from "@/lib/session";
import { isAdminRole } from "@/lib/constants";

// /admin/* dan /reports: Admin sahaja (FR1.6). Semakan di server, bukan di frontend.
export default async function AdminLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  // Serentak: setiap panggilan ke Supabase ialah satu perjalanan rangkaian
  const [, unreadCount] = await Promise.all([runMaintenance(), getUnreadNotificationCount(user)]);

  return (
    <AppShell user={user} unreadCount={unreadCount}>
      {isAdminRole(user.role) ? children : <NoAccess />}
    </AppShell>
  );
}
