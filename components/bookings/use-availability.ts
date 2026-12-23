"use client";

import { useEffect, useState } from "react";

import { checkAvailability } from "@/actions/availability";
import type { LocalDate } from "@/lib/datetime";
import type { AvailabilityResult } from "@/lib/types";

type AvailabilityQuery = {
  dates: LocalDate[];
  startMinutes: number;
  endMinutes: number;
  roomId: string | null;
  equipmentIds: string[];
  excludeReservationId?: string | null; // FR3.10 (v2.24): mod edit
};

type AvailabilityByDate = Record<LocalDate, AvailabilityResult>;

const DEBOUNCE_MS = 250;

// UC04 semasa isi borang, satu panggilan setiap tarikh (FR3.8). Paparan sahaja: server semak semula semasa hantar.
// Hasil disimpan dengan kunci query supaya hasil lama tidak dipapar.
export function useAvailability(query: AvailabilityQuery): {
  availability: AvailabilityResult | null;
  byDate: AvailabilityByDate | null;
  isChecking: boolean;
} {
  const queryKey = JSON.stringify(query);
  const isQueryValid = query.endMinutes > query.startMinutes && query.dates.length > 0;
  const [result, setResult] = useState<{ key: string; data: AvailabilityByDate } | null>(null);

  useEffect(() => {
    if (!isQueryValid) return;
    let isCancelled = false;
    const timer = window.setTimeout(async () => {
      const { dates, ...rest }: AvailabilityQuery = JSON.parse(queryKey);
      const responses = await Promise.all(dates.map((date) => checkAvailability({ date, ...rest })));
      if (isCancelled) return;
      const data: AvailabilityByDate = {};
      responses.forEach((response, index) => {
        if (response.ok) data[dates[index]] = response.data;
      });
      if (Object.keys(data).length === dates.length) setResult({ key: queryKey, data });
    }, DEBOUNCE_MS);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [queryKey, isQueryValid]);

  const byDate = result?.key === queryKey ? result.data : null;
  return {
    availability: byDate ? mergeAvailability(Object.values(byDate)) : null,
    byDate,
    isChecking: isQueryValid && byDate === null,
  };
}

// Gabungan untuk paparan: bilik tersedia hanya jika tersedia semua tarikh; baki unit ikut tarikh paling sedikit
function mergeAvailability(results: AvailabilityResult[]): AvailabilityResult {
  const [first, ...rest] = results;
  return {
    roomAvailable: first.roomAvailable === null ? null : results.every((entry) => entry.roomAvailable === true),
    equipment: first.equipment.map((line) => ({
      ...line,
      remainingUnits: Math.min(
        line.remainingUnits,
        ...rest.map(
          (entry) => entry.equipment.find((other) => other.equipmentId === line.equipmentId)?.remainingUnits ?? line.remainingUnits,
        ),
      ),
    })),
  };
}
