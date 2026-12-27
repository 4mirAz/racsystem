import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";

import { LOCALES, ROLES, THEMES } from "@/lib/constants";
import { countUnreadNotifications } from "@/lib/data/notifications";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { isRacEmail } from "@/lib/validations";

export const PROFILE_COLUMNS = "id, email, full_name, department, position, phone, language, theme, role, is_active";

// Baris profiles dari Supabase disemak dengan Zod. Tiada jenis DB dijana, jadi jangan percaya bentuknya.
const profileRowSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  full_name: z.string(),
  department: z.string().nullable(),
  position: z.string().nullable(),
  phone: z.string().nullable(),
  language: z.enum(LOCALES),
  theme: z.enum(THEMES),
  role: z.enum(ROLES),
  is_active: z.boolean(),
});

// BR1: sesi sah hanya jika emel @rac.gov.my dan profil wujud (dicipta oleh handle_new_user).
// FR13.2 (PRD v2.20): akaun yang dinyahaktif dianggap tiada sesi, jadi semua halaman hantar ke /login.
// getClaims() sahkan JWT, bukan sekadar baca cookie. Satu panggilan bagi setiap request (React cache).
export const getCurrentUser = cache(async (): Promise<Profile | null> => getSupabaseProfile());

async function getSupabaseProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsError || !claims?.sub || !isRacEmail(claims.email)) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", claims.sub)
    .maybeSingle();
  if (error || !data) {
    return null;
  }

  const parsed = profileRowSchema.safeParse(data);
  if (!parsed.success || !parsed.data.is_active) {
    return null;
  }
  const { is_active: _isActive, ...profile } = parsed.data;
  return profile;
}

export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function getUnreadNotificationCount(user: Profile): Promise<number> {
  return countUnreadNotifications(user);
}
