import type { BookingResource } from "@/lib/data/bookings";

// Senarai ringkas sumber dalam satu tempahan: bilik, kemudian peralatan dengan kuantiti
export function BookingResources({ resources }: { resources: BookingResource[] }) {
  return (
    <ul className="flex flex-col gap-0.5">
      {resources.map((resource) => (
        <li key={`${resource.type}-${resource.label}`} className="truncate">
          {resource.label}
          {resource.type === "equipment" && (
            <span className="text-muted-foreground tabular-nums"> × {resource.quantity}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
