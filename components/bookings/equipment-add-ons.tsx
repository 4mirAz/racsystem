"use client";

import { Minus, PackagePlus, Plus, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { EquipmentAvailability } from "@/lib/types";
import { cn } from "@/lib/utils";

import { EquipmentPicker } from "./equipment-picker";
import type { EquipmentOption } from "./form-types";

type EquipmentAddOnsProps = {
  triggerId: string;
  equipments: EquipmentOption[];
  quantities: Record<string, number>;
  availability: EquipmentAvailability[] | null;
  // Baki unit bergantung pada masa; tanpa masa, senarai masih boleh dipilih tetapi baki tidak dipapar
  timeHint: string | null;
  invalid?: boolean;
  onChange: (equipmentId: string, quantity: number) => void;
};

// Senarai pendek item dipilih + dialog carian, supaya borang tidak memanjang bila peralatan bertambah
export function EquipmentAddOns({
  triggerId,
  equipments,
  quantities,
  availability,
  timeHint,
  invalid,
  onChange,
}: EquipmentAddOnsProps) {
  const t = useTranslations("booking");
  const [query, setQuery] = useState("");

  const selected = equipments.filter((item) => (quantities[item.id] ?? 0) > 0);
  const normalizedQuery = query.trim().toLowerCase();
  const matches = equipments.filter(
    (item) =>
      !normalizedQuery ||
      item.name.toLowerCase().includes(normalizedQuery) ||
      (item.specs ?? "").toLowerCase().includes(normalizedQuery),
  );

  return (
    <div className="flex flex-col gap-3">
      {selected.length === 0 ? (
        <p className={cn("text-sm", invalid ? "text-danger" : "text-muted-foreground")}>{t("addOnsEmpty")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {selected.map((item) => {
            const quantity = quantities[item.id] ?? 0;
            const remaining = availability?.find((entry) => entry.equipmentId === item.id)?.remainingUnits;
            const isShort = remaining !== undefined && quantity > remaining;
            return (
              <li key={item.id} className="flex items-center gap-2 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  {remaining !== undefined && (
                    <p className={cn("text-xs", isShort ? "font-medium text-danger" : "text-muted-foreground")}>
                      {t("unitsAvailable", { remaining, total: item.totalUnits })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t("decrease", { name: item.name })}
                    onClick={() => onChange(item.id, quantity - 1)}
                  >
                    <Minus aria-hidden />
                  </Button>
                  <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
                    {quantity}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={quantity >= item.totalUnits}
                    aria-label={t("increase", { name: item.name })}
                    onClick={() => onChange(item.id, quantity + 1)}
                  >
                    <Plus aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("removeItem", { name: item.name })}
                    onClick={() => onChange(item.id, 0)}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog onOpenChange={(open) => open && setQuery("")}>
        <DialogTrigger
          render={
            <Button id={triggerId} type="button" variant="outline" className="self-start" aria-invalid={invalid || undefined}>
              <PackagePlus aria-hidden />
              {selected.length === 0 ? t("addEquipment") : t("editEquipment")}
            </Button>
          }
        />
        <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("addOnsDialogTitle")}</DialogTitle>
            {timeHint && <DialogDescription>{timeHint}</DialogDescription>}
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={query}
              placeholder={t("addOnsSearch")}
              aria-label={t("addOnsSearch")}
              className="h-10 pl-9"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {matches.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("addOnsNoMatch")}</p>
            ) : (
              <EquipmentPicker equipments={matches} quantities={quantities} availability={availability} onChange={onChange} />
            )}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" />}>{t("addOnsDone")}</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
