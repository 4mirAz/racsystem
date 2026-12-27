"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import type { ActionResult } from "@/lib/action-result";
import { LOCALE_COOKIE, LOCALES, ONE_YEAR_SECONDS, THEMES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { profileUpdateSchema } from "@/lib/validations";

const languageSchema = z.enum(LOCALES);
const themeSchema = z.enum(THEMES);

// FR12.1 hingga FR12.3. Boleh dipanggil sebelum log masuk (toggle di /login), jadi sesi tidak wajib.
// Jika ada sesi, simpan juga ke profiles.language.
export async function setLanguage(input: unknown): Promise<ActionResult> {
  const parsed = languageSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorKey: "errors.invalidInput" };
  }

  (await cookies()).set(LOCALE_COOKIE, parsed.data, {
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
    sameSite: "lax",
  });

  const user = await getCurrentUser();
  if (user) {
    // Gagal simpan pilihan bahasa tidak menghalang paparan bertukar (cookie sudah ditulis)
    await savePreference(user, { language: parsed.data });
  }

  return { ok: true, data: undefined };
}

// FR12.3 / FR12.4: tema disimpan dalam profil supaya kekal selepas log masuk semula
export async function setThemePreference(input: unknown): Promise<ActionResult> {
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorKey: "errors.invalidInput" };
  }
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, errorKey: "errors.sessionExpired" };
  }
  await savePreference(user, { theme: parsed.data });
  return { ok: true, data: undefined };
}

async function savePreference(user: Profile, changes: Partial<Pick<Profile, "language" | "theme">>) {
  const supabase = await createClient();
  await supabase.from("profiles").update(changes).eq("id", user.id);
}

// UC02 / FR2.2: pengguna kemas kini profil sendiri. Emel dan peranan tidak boleh diubah
// (lajur itu juga tidak dibenarkan oleh hak lajur dalam database).
export async function updateProfile(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, errorKey: "errors.sessionExpired" };
  }

  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errorKey: "profile.errors.invalid" };
  }

  const { fullName, department, position, phone, language, theme } = parsed.data;
  (await cookies()).set(LOCALE_COOKIE, language, { path: "/", maxAge: ONE_YEAR_SECONDS, sameSite: "lax" });
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      department: department || null,
      position,
      phone,
      language,
      theme,
    })
    .eq("id", user.id);

  if (error) {
    return { ok: false, errorKey: "profile.errors.saveFailed" };
  }
  return { ok: true, data: undefined };
}
