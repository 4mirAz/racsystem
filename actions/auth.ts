"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { completeSignIn } from "@/lib/auth-session";
import { homePathFor } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import { isRacEmail } from "@/lib/validations";

// FR1.1 / FR1.2 (PRD v2.16): emel dan kata laluan melalui Supabase Auth.
// Akaun dicipta oleh Admin di Supabase Dashboard. Kata laluan di-hash oleh Supabase, tidak disimpan oleh sistem.
const signInSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(200),
});

export async function signIn(formData: FormData) {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    redirect("/login?error=credentials");
  }
  // FR1.3 / BR1: hanya @rac.gov.my, disemak sebelum hubungi Supabase
  if (!isRacEmail(parsed.data.email)) {
    redirect("/login?error=domain");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  // Mesej sama untuk emel tiada atau kata laluan salah, supaya akaun tidak boleh diteka
  if (error || !data.user) {
    redirect("/login?error=credentials");
  }

  const role = await completeSignIn(supabase, data.user.id);
  if (!role) {
    redirect("/login?error=signin");
  }
  // FR1.5: Staff ke /calendar, Admin ke /reports
  redirect(homePathFor(role));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
