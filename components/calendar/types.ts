import type { ResourceStatus } from "@/lib/constants";
import type { ResourceRef } from "@/lib/types";

// Data resource yang dihantar dari server ke kalendar (lajur yang perlu sahaja)
export type CalendarResourceOption = {
  ref: ResourceRef;
  label: string;
  name: string;
  shortLabel: string; // kod bilik atau nama equipment, untuk blok dan lajur sempit
  capacity: number | null; // bilik sahaja
  status: ResourceStatus;
  totalUnits: number | null; // equipment sahaja
};
