import "server-only";

import { cache } from "react";
import { z } from "zod";

import { RESOURCE_STATUSES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import type { Equipment, ResourceRef, Room } from "@/lib/types";

import { heldInterval, isOverdueLoan, listHoldings } from "./holding";

const ROOM_COLUMNS = "id, code, name, capacity, floor, location, facilities, image_url, status";
const EQUIPMENT_COLUMNS = "id, name, total_units, specs, image_url, status";

const roomRowSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  capacity: z.number(),
  floor: z.number(),
  location: z.string().nullable(),
  facilities: z.array(z.string()),
  image_url: z.string().nullable(),
  status: z.enum(RESOURCE_STATUSES),
});

const equipmentRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  total_units: z.number(),
  specs: z.string().nullable(),
  image_url: z.string().nullable(),
  status: z.enum(RESOURCE_STATUSES),
});

// Satu query bagi setiap request. RLS: Staff hanya nampak bukan inactive, Admin nampak semua.
const loadResources = cache(async (): Promise<{ rooms: Room[]; equipments: Equipment[] }> => {
  const supabase = await createClient();
  const [rooms, equipments] = await Promise.all([
    supabase.from("rooms").select(ROOM_COLUMNS).order("code"),
    supabase.from("equipments").select(EQUIPMENT_COLUMNS).order("name"),
  ]);
  if (rooms.error || equipments.error) {
    throw new Error("Failed to load resources.");
  }
  return {
    rooms: z.array(roomRowSchema).parse(rooms.data),
    equipments: z.array(equipmentRowSchema).parse(equipments.data),
  };
});

// Resource inactive (soft delete) disembunyikan (FR4.5). Maintenance / damaged dipapar tetapi tidak boleh ditempah.
export async function listVisibleResources(): Promise<{ rooms: Room[]; equipments: Equipment[] }> {
  const { rooms, equipments } = await loadResources();
  return {
    rooms: rooms.filter((room) => room.status !== "inactive"),
    equipments: equipments.filter((item) => item.status !== "inactive"),
  };
}

// Admin: semua termasuk inactive (UC08)
export async function listAllResources(): Promise<{ rooms: Room[]; equipments: Equipment[] }> {
  return loadResources();
}

export async function findResource(
  ref: ResourceRef,
): Promise<{ type: "room"; resource: Room } | { type: "equipment"; resource: Equipment } | null> {
  const { rooms, equipments } = await listVisibleResources();
  if (ref.type === "room") {
    const room = rooms.find((candidate) => candidate.id === ref.id);
    return room ? { type: "room", resource: room } : null;
  }
  const item = equipments.find((candidate) => candidate.id === ref.id);
  return item ? { type: "equipment", resource: item } : null;
}

export type CatalogRoom = Room & { isBusyNow: boolean };
export type CatalogEquipment = Equipment & { availableNow: number; overdueUnits: number };

// FR4.5: penunjuk free now / busy now untuk bilik dan x/y units untuk equipment
// includeInactive untuk Urus Sumber (Admin), katalog Staff sembunyikan inactive
export async function listCatalog(
  now: Date,
  options: { includeInactive: boolean } = { includeInactive: false },
): Promise<{ rooms: CatalogRoom[]; equipments: CatalogEquipment[] }> {
  const [holdings, { rooms, equipments }] = await Promise.all([
    listHoldings(now, new Date(now.getTime() + 1)),
    options.includeInactive ? listAllResources() : listVisibleResources(),
  ]);
  const holdingNow = holdings.filter((holding) => {
    const { start, end } = heldInterval(holding, now);
    return start <= now.getTime() && end > now.getTime();
  });

  return {
    rooms: rooms.map((room) => ({ ...room, isBusyNow: holdingNow.some((holding) => holding.roomId === room.id) })),
    equipments: equipments.map((item) => {
      const held = holdingNow.filter(
        (holding) => holding.equipmentId === item.id && holding.returnStatus !== "returned",
      );
      return {
        ...item,
        overdueUnits: held
          .filter((holding) => isOverdueLoan(holding, now))
          .reduce((sum, holding) => sum + holding.quantity, 0),
        availableNow: Math.max(0, item.total_units - held.reduce((sum, holding) => sum + holding.quantity, 0)),
      };
    }),
  };
}
