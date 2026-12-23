import type { ResourceStatus } from "@/lib/constants";

// Lajur resource yang borang perlukan sahaja

export type RoomOption = {
  id: string;
  code: string;
  name: string;
  capacity: number;
  status: ResourceStatus;
};

export type EquipmentOption = {
  id: string;
  name: string;
  specs: string | null;
  totalUnits: number;
  status: ResourceStatus;
};

export type ConflictSummary = {
  room: RoomOption | null;
  equipment: { item: EquipmentOption; requested: number; remaining: number }[];
};

// FR3.10 (PRD v2.24): borang dibuka dalam mod edit untuk satu tempahan pending
export type BookingEditTarget = {
  reservationId: string;
  reference: string;
};
