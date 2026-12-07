import Image from "next/image";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

// Logo rasmi RAC (public/rac-logo.png, 466x143). Digunakan tanpa ubahsuai: nisbah asal, warna asal.
const LOGO_WIDTH = 466;
const LOGO_HEIGHT = 143;

// Dark Mode: plat putih di belakang logo supaya biru gelap kekal jelas. Logo tidak diubah.
export function BrandLogo({ height = 32, alt = "", className }: { height?: number; alt?: string; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit shrink-0 rounded-md dark:bg-white dark:px-1.5 dark:py-1", className)}>
      <Image
        src="/rac-logo.png"
        alt={alt}
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        priority
        unoptimized // hantar fail asal tanpa mampatan semula
        style={{ height, width: "auto" }}
      />
    </span>
  );
}

// Logo sudah memaparkan nama organisasi, jadi hanya nama sistem dipapar di sebelahnya
export function BrandName({ className }: { className?: string }) {
  const t = useTranslations("app");

  return <span className={cn("text-sm leading-tight font-semibold", className)}>{t("name")}</span>;
}
