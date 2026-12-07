"use client";

import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

import type { ConflictSummary } from "./form-types";

type ConflictAlertProps = {
  conflict: ConflictSummary;
  // FR3.8: label tarikh yang bertindih bila lebih dari satu tarikh dipilih
  conflictDates?: string[];
  isJoining: boolean;
  onJoinWaitingList: () => void;
  onChangeTime: () => void;
};

// FR4.4 dan DESIGN_SYSTEM Section 8: kotak merah, sebab, Join Waiting List dan Ubah Masa.
export function ConflictAlert({ conflict, conflictDates = [], isJoining, onJoinWaitingList, onChangeTime }: ConflictAlertProps) {
  const t = useTranslations();

  return (
    <Alert variant="destructive" id="booking-conflict" tabIndex={-1} className="outline-none">
      <CircleAlert aria-hidden />
      <AlertTitle>{t("booking.conflictTitle")}</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <ul className="list-disc pl-4">
          {conflict.room && (
            <li>{t("booking.conflictRoom", { name: `${conflict.room.code} ${conflict.room.name}` })}</li>
          )}
          {conflict.equipment.map(({ item, requested, remaining }) => (
            <li key={item.id}>
              {t("booking.conflictEquipment", { name: item.name, requested, remaining })}
            </li>
          ))}
        </ul>
        {conflictDates.length > 0 && <p>{t("booking.conflictDates", { dates: conflictDates.join(", ") })}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={isJoining} onClick={onJoinWaitingList}>
            {t("waiting.join")}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onChangeTime}>
            {t("booking.changeTime")}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
