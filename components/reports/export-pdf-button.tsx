"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

// FR10.5 (PRD v2.21): PDF melalui dialog cetak pelayar (Simpan sebagai PDF). Susun atur cetakan
// dalam app/(admin)/reports/page.tsx dan app/globals.css. Tajuk dokumen jadi nama fail PDF.
export function ExportPdfButton({ fileName }: { fileName: string }) {
  const t = useTranslations("reports");

  function print() {
    const previousTitle = document.title;
    document.title = fileName;
    window.addEventListener("afterprint", () => (document.title = previousTitle), { once: true });
    window.print();
  }

  return (
    <Button variant="outline" onClick={print}>
      <FileText aria-hidden />
      {t("exportPdf")}
    </Button>
  );
}
