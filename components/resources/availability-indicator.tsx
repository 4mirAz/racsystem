import { cn } from "@/lib/utils";

export type AvailabilityTone = "free" | "busy";

// FR4.5: titik + teks status semasa (kosong / sedang digunakan / baki unit). Warna dari token success dan warning.
export function AvailabilityIndicator({
  tone,
  text,
}: {
  tone: AvailabilityTone;
  text: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        tone === "free" ? "text-success" : "text-warning",
      )}
    >
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          tone === "free" ? "bg-success" : "bg-warning",
        )}
        aria-hidden
      />
      {text}
    </span>
  );
}
