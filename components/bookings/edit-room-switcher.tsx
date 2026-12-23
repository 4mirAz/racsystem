"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import type { RoomOption } from "./form-types";

const SWITCHER_ID = "edit-room-switcher";

// FR3.10 (PRD v2.24): tukar bilik semasa edit. Halaman dimuat semula dengan jadual bilik baharu.
export function EditRoomSwitcher({
  reservationId,
  rooms,
  currentRoomId,
}: {
  reservationId: string;
  rooms: RoomOption[];
  currentRoomId: string;
}) {
  const t = useTranslations("bookingEdit");
  const router = useRouter();
  const items = Object.fromEntries(rooms.map((room) => [room.id, `${room.code} · ${room.name}`]));

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={SWITCHER_ID} className="text-[13px]">
        {t("room")}
      </Label>
      <Select
        items={items}
        value={currentRoomId}
        onValueChange={(value) => {
          if (typeof value === "string" && value !== currentRoomId) {
            router.replace(`/bookings/${reservationId}/edit?room=${value}`);
          }
        }}
      >
        <SelectTrigger id={SWITCHER_ID} className="h-10 w-full sm:w-96">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {rooms.map((room) => (
            <SelectItem key={room.id} value={room.id}>
              {items[room.id]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{t("roomHint")}</p>
    </div>
  );
}
