import { getLocale, getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { ProfileForm } from "@/components/profile/profile-form";
import type { Locale } from "@/lib/constants";
import { requireUser } from "@/lib/session";

// UC02. Staff dan Admin.
export default async function ProfilePage() {
  const user = await requireUser();
  const t = await getTranslations();
  const locale: Locale = (await getLocale()) === "en" ? "en" : "ms";

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t("nav.profile")} description={t("profile.description")} />
      <ProfileForm profile={user} currentLocale={locale} />
    </div>
  );
}
