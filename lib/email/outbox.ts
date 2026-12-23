import "server-only";

import { after } from "next/server";
import { z } from "zod";

import { LOCALES, NOTIFICATION_TYPES, ROLES } from "@/lib/constants";
import { notificationHref } from "@/lib/data/notifications";
import { getSiteUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

import { isEmailConfigured, sendEmail } from "./mailer";
import { emailTranslator, renderEmail } from "./template";

// PRD v2.23 (FR7.1): salinan emel bagi notifikasi dalam sistem, corak outbox.
// Notifikasi dicipta oleh fungsi SQL; di sini server ambil baris belum diemel dan hantar.

const BATCH_SIZE = 20;

const outboxRowSchema = z.object({
  id: z.string(),
  recipient_id: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  reservation_id: z.string().nullable(),
  title_ms: z.string(),
  title_en: z.string(),
  message_ms: z.string(),
  message_en: z.string(),
});

const recipientSchema = z.object({
  id: z.string(),
  email: z.string(),
  language: z.enum(LOCALES),
  role: z.enum(ROLES),
  is_active: z.boolean(),
});

// Panggil selepas tindakan yang mungkin mencipta notifikasi. Berjalan selepas respons dihantar,
// jadi pengguna tidak menunggu SMTP. Baris yang tertinggal dihantar pada flush seterusnya.
export function scheduleEmailFlush(): void {
  if (!isEmailConfigured()) return;
  after(flushEmailOutbox);
}

export async function flushEmailOutbox(): Promise<void> {
  if (!isEmailConfigured()) return;
  const admin = createAdminClient();

  const { data, error } = await admin.rpc("claim_email_outbox", { p_limit: BATCH_SIZE });
  if (error) {
    console.error("claim_email_outbox failed", error.code);
    return;
  }
  const rows = z.array(outboxRowSchema).parse(data ?? []);
  if (rows.length === 0) return;

  const recipientIds = [...new Set(rows.map((row) => row.recipient_id))];
  const { data: profileData, error: profileError } = await admin
    .from("profiles")
    .select("id, email, language, role, is_active")
    .in("id", recipientIds);
  if (profileError) {
    console.error("outbox recipients failed", profileError.code);
    await releaseClaims(rows.map((row) => row.id));
    return;
  }
  const recipients = new Map(z.array(recipientSchema).parse(profileData).map((profile) => [profile.id, profile]));

  const done: string[] = [];
  const failed: string[] = [];
  const siteUrl = getSiteUrl();

  for (const row of rows) {
    const recipient = recipients.get(row.recipient_id);
    // Akaun tidak aktif atau dipadam: tiada emel, tanda selesai supaya tidak dicuba lagi
    if (!recipient || !recipient.is_active) {
      done.push(row.id);
      continue;
    }

    const locale = recipient.language;
    const t = emailTranslator(locale);
    const title = locale === "en" ? row.title_en : row.title_ms;
    const message = locale === "en" ? row.message_en : row.message_ms;
    const { text, html } = renderEmail({
      locale,
      heading: title,
      paragraphs: [message],
      actionLabel: t("notification.action"),
      actionUrl: `${siteUrl}${notificationHref(row.type, row.reservation_id, recipient.role)}`,
      footer: t("notification.footer"),
    });

    const sent = await sendEmail({ to: recipient.email, subject: `${title} | ${t("brand")}`, text, html });
    (sent ? done : failed).push(row.id);
  }

  const now = new Date().toISOString();
  if (done.length > 0) {
    const { error: doneError } = await admin
      .from("notifications")
      .update({ emailed_at: now, email_claimed_at: null })
      .in("id", done);
    if (doneError) console.error("outbox mark sent failed", doneError.code);
  }
  await releaseClaims(failed);
}

// Lepaskan pegangan supaya flush seterusnya cuba semula (had 3 cubaan dalam claim_email_outbox)
async function releaseClaims(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await createAdminClient()
    .from("notifications")
    .update({ email_claimed_at: null })
    .in("id", ids);
  if (error) console.error("outbox release failed", error.code);
}
