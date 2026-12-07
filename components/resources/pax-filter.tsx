"use client";

import { Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROOM_PAX_OPTIONS } from "@/lib/constants";

const ANY_VALUE = "any";

type PaxFilterProps = {
  value: number | null;
  query: string;
  facilities: string[];
};

// Tapis bilik ikut bilangan orang. Pilih nilai terus tukar ke tab Bilik supaya peralatan tidak bercampur.
export function PaxFilter({ value, query, facilities }: PaxFilterProps) {
  const t = useTranslations("resourcesPage");
  const router = useRouter();
  const items = {
    [ANY_VALUE]: t("paxAny"),
    ...Object.fromEntries(
      ROOM_PAX_OPTIONS.map((pax) => [String(pax), t("paxMin", { count: pax })]),
    ),
  };

  function change(next: unknown) {
    if (typeof next !== "string") return;
    const search = new URLSearchParams({ type: "room" });
    if (next !== ANY_VALUE) search.set("pax", next);
    if (query) search.set("q", query);
    facilities.forEach((facility) => search.append("facility", facility));
    router.push(`/resources?${search.toString()}`);
  }

  return (
    <Select
      items={items}
      value={value === null ? ANY_VALUE : String(value)}
      onValueChange={change}
    >
      <SelectTrigger
        aria-label={t("paxFilter")}
        className="h-10 w-full md:w-44"
      >
        <Users aria-hidden className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY_VALUE}>{t("paxAny")}</SelectItem>
        {ROOM_PAX_OPTIONS.map((pax) => (
          <SelectItem key={pax} value={String(pax)}>
            {t("paxMin", { count: pax })}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
