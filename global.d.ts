import type { Locale } from "@/lib/constants";
import type messages from "./messages/ms.json";

// Kunci terjemahan ditaip ikut ms.json. Kunci yang tiada akan jadi ralat TypeScript.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
