import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// DESIGN_SYSTEM Section 13: ikon ringkas, tajuk, teks bantuan, butang tindakan
export function EmptyState({
  icon: Icon,
  title,
  help,
  action,
}: {
  icon: LucideIcon;
  title: string;
  help?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-12 text-center">
      <Icon className="size-8 text-muted-foreground" aria-hidden />
      <div>
        <p className="font-semibold">{title}</p>
        {help && <p className="mt-1 text-muted-foreground">{help}</p>}
      </div>
      {action}
    </div>
  );
}
