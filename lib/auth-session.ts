import "server-only";

import { cookies } from "next/headers";

import { LOCALE_COOKIE, LOCALES, ONE_YEAR_SECONDS, ROLES, type Role } from "@/lib/constants";
import type { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

// Selepas Supabase Auth sahkan pengguna: profil mesti wujud (trigger handle_new_user).
// Pulangkan peranan untuk redirect FR1.5, "inactive" jika akaun dinyahaktif Admin (FR13.2),
// atau null jika sesi tidak sah. Selain peranan, sesi ditamatkan.
// Guna client yang sama: sesi baharu sudah dalam memori walaupun cookie belum dihantar ke pelayar.
export async function completeSignIn(
  supabase: SupabaseServerClient,
  userId: string,
): Promise<Role | "inactive" | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, language, is_active")
    .eq("id", userId)
    .maybeSingle();
  const role = ROLES.find((value) => value === profile?.role);
  if (!role) {
    await supabase.auth.signOut();
    return null;
  }
  if (profile?.is_active !== true) {
    await supabase.auth.signOut();
    return "inactive";
  }

  // FR12.3: bahasa dari profil kekal selepas log masuk semula
  const language = LOCALES.find((value) => value === profile?.language);
  if (language) {
    (await cookies()).set(LOCALE_COOKIE, language, { path: "/", maxAge: ONE_YEAR_SECONDS, sameSite: "lax" });
  }
  return role;
}
