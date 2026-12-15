import { getFormatter } from "next-intl/server";

import type { NotificationRow } from "@/lib/data/notifications";

import { NotificationItem } from "./notification-item";

export async function NotificationList({ rows }: { rows: NotificationRow[] }) {
  const format = await getFormatter();
  const now = new Date();

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {rows.map((row) => (
        <li key={row.id} data-reveal>
          <NotificationItem row={row} timeLabel={format.relativeTime(new Date(row.createdAt), now)} />
        </li>
      ))}
    </ul>
  );
}
