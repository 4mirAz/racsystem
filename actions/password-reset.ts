"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { LOCALES } from "@/lib/constants";
import { isEmailConfigured, sendEmail } from "@/lib/email/mailer";
import { emailTranslator, renderEmail } from "@/lib/email/template";
import { getSiteUrl } from "@/lib/env";
import { RECOVERY_COOKIE, RESET_REQUEST_INTERVAL_MS } from "@/lib/password-reset";
import { getCurrentUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  isResetPasswordErrorKey,
  resetPasswordSchema,
  type ResetPasswordErrorKey,
} from "@/lib/validations";

// FR1.9 (PRD v2.23): reset kata laluan sendiri melalui emel.

export type ForgotPasswordState = {
  status: "idle" | "sent" | "invalid" | "unavailable";
  email: string;
};

const resetProfileSchema = z.object({
  id: z.string(),
  email: z.string(),
  language: z.enum(LOCALES),
  is_active: z.boolean(),
});

const RATE_KEY = "__racResetRequests";
const globalState = globalThis as typeof globalThis & { [RATE_KEY]?: Map<string, number> };

export async function requestPasswordReset(
  _previous: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = forgotPasswordSchema.safeParse({ email });
  // BR1: hanya @rac.gov.my, disemak sebelum hubungi Supabase
  if (!parsed.success) {
    return { status: "invalid", email };
  }
  if (!isEmailConfigured()) {
    return { status: "unavailable", email };
  }

  // Mesej yang sama dipulangkan sama ada akaun wujud atau tidak, supaya akaun tidak boleh diteka
  await sendResetEmail(parsed.data.email);
  return { status: "sent", email: parsed.data.email };
}

async function sendResetEmail(email: string): Promise<void> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, email, language, is_active")
    .eq("email", email)
    .maybeSingle();
  if (error) {
    console.error("reset profile lookup failed", error.code);
    return;
  }
  const profile = resetProfileSchema.safeParse(data);
  // Akaun tiada atau tidak aktif: tiada emel (akaun tidak aktif tidak boleh log masuk, PRD v2.20)
  if (!profile.success || !profile.data.is_active) return;

  // Had sekali seminit bagi setiap akaun (proses ini dan rekod Supabase Auth)
  const requests = (globalState[RATE_KEY] ??= new Map());
  const now = Date.now();
  if (now - (requests.get(profile.data.id) ?? 0) < RESET_REQUEST_INTERVAL_MS) return;
  const { data: authUser } = await admin.auth.admin.getUserById(profile.data.id);
  const lastSent = authUser.user?.recovery_sent_at ? Date.parse(authUser.user.recovery_sent_at) : 0;
  if (now - lastSent < RESET_REQUEST_INTERVAL_MS) return;
  requests.set(profile.data.id, now);

  // Pautan sekali guna dari Supabase Auth (luput ikut tetapan OTP, default 1 jam).
  // Token hash dihantar ke /auth/confirm kita sendiri supaya sesi diset di server (cookie).
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (linkError || !link.properties?.hashed_token) {
    console.error("generateLink failed", linkError?.code ?? "no_token");
    return;
  }
  const actionUrl = `${getSiteUrl()}/auth/confirm?token_hash=${encodeURIComponent(link.properties.hashed_token)}&type=recovery`;

  const locale = profile.data.language;
  const t = emailTranslator(locale);
  const { text, html } = renderEmail({
    locale,
    heading: t("reset.heading"),
    paragraphs: [t("reset.body", { email }), t("reset.expiry"), t("reset.ignore")],
    actionLabel: t("reset.action"),
    actionUrl,
    footer: t("reset.footer"),
  });
  await sendEmail({ to: profile.data.email, subject: `${t("reset.subject")} | ${t("brand")}`, text, html });
}

export type ResetPasswordState = {
  formError: ResetPasswordErrorKey | null;
  fieldErrors: Partial<Record<"password" | "confirmPassword", ResetPasswordErrorKey>>;
};

export async function updatePassword(_previous: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const user = await getCurrentUser();
  const cookieStore = await cookies();
  // Hanya sesi dari pautan emel reset (cookie penanda sepadan dengan pengguna)
  if (!user || cookieStore.get(RECOVERY_COOKIE)?.value !== user.id) {
    return { formError: "expired", fieldErrors: {} };
  }

  const parsed = resetPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) {
    const fieldErrors: ResetPasswordState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] === "confirmPassword" ? "confirmPassword" : "password";
      if (!fieldErrors[field]) {
        fieldErrors[field] = isResetPasswordErrorKey(issue.message) ? issue.message : "failed";
      }
    }
    return { formError: null, fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") {
      return { formError: null, fieldErrors: { password: "samePassword" } };
    }
    if (error.code === "weak_password") {
      return { formError: null, fieldErrors: { password: "passwordShort" } };
    }
    return { formError: error.code === "session_expired" ? "expired" : "failed", fieldErrors: {} };
  }

  // Tamatkan sesi pemulihan; pengguna log masuk semula dengan kata laluan baharu
  cookieStore.delete(RECOVERY_COOKIE);
  await supabase.auth.signOut();
  redirect("/login?reset=success");
}
