import { AppShell } from "@/components/layout/app-shell";
import { runMaintenance } from "@/lib/maintenance";
import { getUnreadNotificationCount, requireUser } from "@/lib/session";

// Laluan Staff dan Admin. Semakan peranan khusus dibuat dalam halaman (contoh /bookings Staff sahaja).
export default async function StaffLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  await runMaintenance();
  const unreadCount = await getUnreadNotificationCount(user);

  return (
    <AppShell user={user} unreadCount={unreadCount}>
      {children}
    </AppShell>
  );
}
