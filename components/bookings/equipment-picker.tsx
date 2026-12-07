"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EquipmentAvailability } from "@/lib/types";
import { cn } from "@/lib/utils";

import type { EquipmentOption } from "./form-types";

type EquipmentPickerProps = {
  equipments: EquipmentOption[];
  quantities: Record<string, number>;
  availability: EquipmentAvailability[] | null;
  onChange: (equipmentId: string, quantity: number) => void;
};

// DESIGN_SYSTEM Section 8.6: senarai dengan stepper kuantiti dan baki unit contoh 3 / 5 units.
export function EquipmentPicker({ equipments, quantities, availability, onChange }: EquipmentPickerProps) {
  const t = useTranslations();

  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {equipments.map((item) => {
        const quantity = quantities[item.id] ?? 0;
        const isActive = item.status === "active";
        const remaining = availability?.find((entry) => entry.equipmentId === item.id)?.remainingUnits;
        const isShort = remaining !== undefined && quantity > remaining;
        const inputId = `equipment-${item.id}`;

        return (
          <li key={item.id} className={cn("flex flex-wrap items-center gap-3 p-3", !isActive && "opacity-60")}>
            <div className="min-w-0 flex-1">
              <label htmlFor={inputId} className="block font-medium">
                {item.name}
              </label>
              {item.specs && <p className="truncate text-xs text-muted-foreground">{item.specs}</p>}
              <p className={cn("text-xs", isShort ? "font-medium text-danger" : "text-muted-foreground")}>
                {isActive
                  ? t("booking.unitsAvailable", {
                      remaining: remaining ?? "–",
                      total: item.totalUnits,
                    })
                  : t(`resourceStatus.${item.status}`)}
              </p>
            </div>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!isActive || quantity === 0}
                aria-label={t("booking.decrease", { name: item.name })}
                onClick={() => onChange(item.id, quantity - 1)}
              >
                <Minus aria-hidden />
              </Button>
              <Input
                id={inputId}
                type="number"
                inputMode="numeric"
                min={0}
                max={item.totalUnits}
                value={quantity}
                disabled={!isActive}
                aria-label={t("booking.quantityOf", { name: item.name })}
                aria-invalid={isShort || undefined}
                className="h-10 w-14 text-center tabular-nums"
                onChange={(event) => {
                  const next = Number.parseInt(event.target.value, 10);
                  onChange(item.id, Number.isNaN(next) ? 0 : next);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={!isActive || quantity >= item.totalUnits}
                aria-label={t("booking.increase", { name: item.name })}
                onClick={() => onChange(item.id, quantity + 1)}
              >
                <Plus aria-hidden />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
