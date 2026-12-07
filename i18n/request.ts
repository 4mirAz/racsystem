import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALES, type Locale } from "@/lib/constants";
import { APP_TIME_ZONE } from "@/lib/datetime";

// FR12.1: pilihan disimpan > bahasa pelayar > BM.
// Fasa 5 akan selaraskan cookie ini dengan profiles.language selepas log masuk (FR12.3).
export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  const messages = (await import(`../messages/${locale}.json`)).default;

  // Zon masa tetap supaya server dan pelayar format masa yang sama
  return { locale, messages, timeZone: APP_TIME_ZONE };
});

async function resolveLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const saved = cookieStore.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) {
    return saved;
  }

  const headerStore = await headers();
  const acceptLanguage = headerStore.get("accept-language") ?? "";
  const browserLocale = acceptLanguage
    .split(",")
    .map((part) => part.split(";")[0].trim().slice(0, 2).toLowerCase())
    .find(isLocale);

  return browserLocale ?? DEFAULT_LOCALE;
}

function isLocale(value: string | undefined): value is Locale {
  return LOCALES.some((locale) => locale === value);
}
