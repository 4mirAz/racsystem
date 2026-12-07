"use client";

import { ChevronRight, Laptop, Users } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { newBookingHref } from "@/lib/calendar-view";
import { type LocalDate, localDateToDisplayDate, localToInstant, minutesToTimeLabel } from "@/lib/datetime";
import type { CalendarEvent } from "@/lib/types";

import type { CalendarResourceOption } from "./types";

export type RoomChooserSlot = { day: LocalDate; startMinutes: number; endMinutes: number };

type RoomChooserDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slot: RoomChooserSlot;
  rooms: CalendarResourceOption[];
  events: CalendarEvent[];
};

// Klik slot kosong dalam Semua bilik (Week): senarai bilik aktif yang kosong pada masa itu, atau peralatan sahaja.
// Paparan sahaja; halaman bilik dan server semak semula (BR4, BR6).
export function RoomChooserDialog({ open, onOpenChange, slot, rooms, events }: RoomChooserDialogProps) {
  const t = useTranslations();
  const format = useFormatter();

  const start = localToInstant(slot.day, slot.startMinutes);
  const end = localToInstant(slot.day, slot.endMinutes);
  const busyRoomIds = new Set(
    events
      .filter((event) => new Date(event.startAt) < end && new Date(event.endAt) > start)
      .map((event) => event.resourceId),
  );
  const freeRooms = rooms.filter((room) => room.status === "active" && !busyRoomIds.has(room.ref.id));
  const unavailableCount = rooms.length - freeRooms.length;
  const range = { date: slot.day, startMinutes: slot.startMinutes, endMinutes: slot.endMinutes };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("calendar.chooseRoomTitle")}</DialogTitle>
          <DialogDescription>
            {format.dateTime(localDateToDisplayDate(slot.day), { weekday: "long", day: "numeric", month: "long" })},{" "}
            {minutesToTimeLabel(slot.startMinutes)} – {minutesToTimeLabel(slot.endMinutes)}
          </DialogDescription>
        </DialogHeader>

        <section className="flex min-h-0 flex-col gap-2" aria-labelledby="room-chooser-free">
          <div className="flex items-baseline justify-between gap-2">
            <h3 id="room-chooser-free" className="text-[13px] font-medium">
              {t("calendar.freeRooms", { count: freeRooms.length })}
            </h3>
            {freeRooms.length > 0 && unavailableCount > 0 && (
              <span className="text-xs text-muted-foreground">{t("calendar.busyRooms", { count: unavailableCount })}</span>
            )}
          </div>
          {freeRooms.length > 0 ? (
            <ul className="-mx-2 flex max-h-[60dvh] flex-col overflow-y-auto [scrollbar-width:thin]">
              {freeRooms.map((room) => (
                <li key={room.ref.id}>
                  <Link
                    href={newBookingHref({ ...range, resource: room.ref })}
                    aria-label={t("calendar.bookRoom", { name: room.label })}
                    className="group flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="w-14 shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums group-hover:bg-background">
                      {room.shortLabel}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{room.name}</span>
                    {room.capacity !== null && (
                      <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Users className="size-3.5" aria-hidden />
                        {room.capacity}
                      </span>
                    )}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{t("calendar.noFreeRooms")}</p>
          )}
        </section>

        <DialogFooter>
          <Link href={newBookingHref(range)} className={buttonVariants({ variant: "outline" })}>
            <Laptop aria-hidden />
            {t("booking.equipmentOnlyLink")}
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
