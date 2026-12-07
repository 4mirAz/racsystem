import { DoorOpen, Package } from "lucide-react";

import type { ResourceType } from "@/lib/types";

// DESIGN_SYSTEM Section 16: nisbah 16:9, radius 12px. Tiada gambar: ikon + nama.
export function ResourceImage({
  type,
  name,
  imageUrl,
}: {
  type: ResourceType;
  name: string;
  imageUrl: string | null;
}) {
  const Icon = type === "room" ? DoorOpen : Package;

  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage, saiz sudah dimampat < 1MB
    return <img src={imageUrl} alt={name} className="aspect-video w-full rounded-xl object-cover" loading="lazy" />;
  }

  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl bg-muted text-muted-foreground">
      <Icon className="size-8" aria-hidden />
      <span className="px-4 text-center text-sm font-medium">{name}</span>
    </div>
  );
}
