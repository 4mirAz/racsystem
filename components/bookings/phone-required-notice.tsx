import { Phone } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";

// FR2.1 (PRD v2.27): telefon wajib sebelum menempah supaya Admin boleh hubungi peminta.
// Semakan muktamad di create_reservations (RAC_PHONE_REQUIRED).
export function PhoneRequiredNotice() {
  const t = useTranslations("booking");

  return (
    <Alert>
      <Phone aria-hidden />
      <AlertTitle>{t("phoneRequiredTitle")}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <p>{t("phoneRequiredHelp")}</p>
        <Link href="/profile" className={buttonVariants({ size: "sm" })}>
          {t("phoneRequiredAction")}
        </Link>
      </AlertDescription>
    </Alert>
  );
}
