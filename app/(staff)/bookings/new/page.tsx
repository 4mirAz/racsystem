import { DoorOpen, Laptop } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { NoAccess } from "@/components/layout/no-access";
import { PageHeader } from "@/components/layout/page-header";
import { firstValue } from "@/lib/booking-params";
import { requireUser } from "@/lib/session";

// FR3.1 (PRD v2.2): dua aliran. Pautan lama ?room= / ?equipment= dihantar terus ke aliran betul.
export default async function NewBookingPage({ searchParams }: PageProps<"/bookings/new">) {
  const user = await requireUser();
  if (user.role !== "staff") return <NoAccess />;

  const params = await searchParams;
  const forwarded = new URLSearchParams();
  for (const key of ["date", "start", "end", "title", "qty", "equipment"]) {
    const value = firstValue(params[key]);
    if (value) forwarded.set(key, value);
  }
  const roomId = firstValue(params.room);
  if (roomId) {
    forwarded.delete("equipment");
    forwarded.delete("qty");
    redirect(`/bookings/new/room/${encodeURIComponent(roomId)}?${forwarded.toString()}`);
  }
  if (forwarded.has("equipment")) redirect(`/bookings/new/equipment?${forwarded.toString()}`);

  const t = await getTranslations("booking");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("chooseTitle")} description={t("chooseDescription")} />
      <ul className="grid gap-4 md:grid-cols-2">
        <ChoiceLink href="/resources?type=room" icon={DoorOpen} title={t("chooseRoom")} help={t("chooseRoomHelp")} />
        <ChoiceLink href="/bookings/new/equipment" icon={Laptop} title={t("chooseEquipment")} help={t("chooseEquipmentHelp")} />
      </ul>
    </div>
  );
}

function ChoiceLink({ href, icon: Icon, title, help }: { href: string; icon: LucideIcon; title: string; help: string }) {
  return (
    <li>
      <Link
        href={href}
        className="flex h-full items-start gap-4 rounded-xl border border-border bg-surface p-5 transition-colors outline-none hover:border-primary hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Icon className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
        <span className="flex flex-col gap-1">
          <span className="font-semibold">{title}</span>
          <span className="text-sm text-muted-foreground">{help}</span>
        </span>
      </Link>
    </li>
  );
}
