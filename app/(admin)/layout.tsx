import { AppShell } from "@/components/layout/app-shell";
import { NoAccess } from "@/components/layout/no-access";
import { runMaintenance } from "@/lib/maintenance";
import { getUnreadNotificationCount, requireUser } from "@/lib/session";

// /admin/* dan /reports: Admin sahaja (FR1.6). Semakan di server, bukan di frontend.
export default async function AdminLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  await runMaintenance();
  const unreadCount = await getUnreadNotificationCount(user);

  return (
    <AppShell user={user} unreadCount={unreadCount}>
      {user.role === "admin" ? children : <NoAccess />}
    </AppShell>
  );
}
