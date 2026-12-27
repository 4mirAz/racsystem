"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { completeSignIn } from "@/lib/auth-session";
import { LOCALE_COOKIE, LOCALES } from "@/lib/constants";
import { homePathFor } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import { isRacEmail, isRegisterErrorKey, registerSchema, type RegisterErrorKey } from "@/lib/validations";

// FR1.1 / FR1.2 (PRD v2.19): emel dan kata laluan melalui Supabase Auth.
// Akaun dicipta melalui /register (FR1.8). Kata laluan di-hash oleh Supabase, tidak disimpan oleh sistem.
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
  if (role === "inactive") {
    redirect("/login?error=inactive");
  }
  if (!role) {
    redirect("/login?error=signin");
  }
  // FR1.5: Staff ke /calendar, Admin ke /reports
  redirect(homePathFor(role));
}

export type RegisterField = "fullName" | "email" | "department" | "position" | "phone" | "password" | "confirmPassword";
export type RegisterState = {
  // Kunci di bawah register.errors.* dalam messages/
  formError: RegisterErrorKey | null;
  fieldErrors: Partial<Record<RegisterField, RegisterErrorKey>>;
  // Nilai dihantar semula supaya borang tidak kosong selepas ralat (kata laluan tidak dipulangkan)
  values: { fullName: string; email: string; department: string; position: string; phone: string };
};

const REGISTER_FIELDS: RegisterField[] = ["fullName", "email", "department", "position", "phone", "password", "confirmPassword"];

function isRegisterField(value: unknown): value is RegisterField {
  return REGISTER_FIELDS.some((field) => field === value);
}

// FR1.8 (PRD v2.19): Staff daftar akaun sendiri dengan emel @rac.gov.my. Tiada pengesahan emel
// dan tiada kelulusan akaun: profil terus dicipta dengan peranan staff oleh trigger handle_new_user.
export async function signUp(_previous: RegisterState, formData: FormData): Promise<RegisterState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    department: String(formData.get("department") ?? ""),
    position: String(formData.get("position") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };
  const values = { fullName: raw.fullName, email: raw.email, department: raw.department, position: raw.position, phone: raw.phone };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: RegisterState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (isRegisterField(field) && !fieldErrors[field]) {
        fieldErrors[field] = isRegisterErrorKey(issue.message) ? issue.message : "failed";
      }
    }
    return { formError: null, fieldErrors, values };
  }

  const { fullName, email, department, position, phone, password } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });

  if (error) {
    // Jangan log emel penuh (AGENTS.md Section 6)
    const errorKey: RegisterErrorKey =
      error.code === "user_already_exists" || error.code === "email_exists"
        ? "emailTaken"
        : error.code === "signup_disabled"
          ? "closed"
          : error.code === "weak_password"
            ? "passwordShort"
            : "failed";
    if (errorKey === "emailTaken") {
      return { formError: null, fieldErrors: { email: errorKey }, values };
    }
    return { formError: errorKey, fieldErrors: {}, values };
  }
  // Tiada sesi bermaksud pengesahan emel masih aktif di Supabase (patut dimatikan, supabase/SETUP.md)
  if (!data.user || !data.session) {
    return { formError: "confirmRequired", fieldErrors: {}, values };
  }

  const role = await completeSignIn(supabase, data.user.id);
  if (!role || role === "inactive") {
    return { formError: "failed", fieldErrors: {}, values };
  }

  // Jawatan, telefon (PRD v2.27), jabatan dan bahasa semasa disimpan dalam profil
  // (hak lajur membenarkan pengguna kemas kini profil sendiri)
  const locale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const language = LOCALES.find((value) => value === locale);
  await supabase
    .from("profiles")
    .update({ position, phone, ...(department ? { department } : {}), ...(language ? { language } : {}) })
    .eq("id", data.user.id);

  redirect(homePathFor(role));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
