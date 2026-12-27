import "server-only";

import type { ReservationItem } from "@/lib/types";

import type { ResourceLookup, Snapshot } from "./snapshot";

// Label dari data yang sudah dimuat (snapshot), bukan query satu per satu (elak N+1).

export function roomLabel(roomId: string | null, lookup: ResourceLookup): string {
  const room = lookup.rooms.find((candidate) => candidate.id === roomId);
  return room ? `${room.code} · ${room.name}` : "";
}

export function equipmentLabel(equipmentId: string | null, lookup: ResourceLookup): string {
  return lookup.equipments.find((candidate) => candidate.id === equipmentId)?.name ?? "";
}

export function itemLabel(
  item: Pick<ReservationItem, "resource_type" | "room_id" | "equipment_id">,
  lookup: ResourceLookup,
): string {
  return item.resource_type === "room" ? roomLabel(item.room_id, lookup) : equipmentLabel(item.equipment_id, lookup);
}

export function profileSummary(
  profileId: string | null,
  snapshot: Pick<Snapshot, "profiles">,
): { name: string; department: string | null; position: string | null; phone: string | null } {
  const profile = profileId ? snapshot.profiles.find((candidate) => candidate.id === profileId) : undefined;
  return {
    name: profile?.full_name ?? "",
    department: profile?.department ?? null,
    position: profile?.position ?? null,
    phone: profile?.phone ?? null,
  };
}
