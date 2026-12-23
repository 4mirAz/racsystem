import "server-only";

import { createTranslator } from "next-intl";

import type { Locale } from "@/lib/constants";
import en from "@/messages/en.json";
import ms from "@/messages/ms.json";

import { escapeHtml } from "./mailer";

// Teks emel dari messages/ (AGENTS.md Section 6). Emel dihantar di luar permintaan pengguna,
// jadi bahasa ikut profiles.language penerima, bukan cookie.
export function emailTranslator(locale: Locale) {
  return createTranslator({ locale, messages: locale === "en" ? en : ms, namespace: "email" });
}

type EmailLayout = {
  locale: Locale;
  heading: string;
  paragraphs: string[];
  actionLabel: string;
  actionUrl: string;
  footer: string;
};

// Susun atur ringkas yang selamat untuk klien emel: jadual, gaya sebaris, warna primary DESIGN_SYSTEM.
export function renderEmail({ locale, heading, paragraphs, actionLabel, actionUrl, footer }: EmailLayout) {
  const t = emailTranslator(locale);
  const brand = t("brand");

  const text = [brand, "", heading, "", ...paragraphs, "", `${actionLabel}: ${actionUrl}`, "", footer].join("\n");

  const body = paragraphs
    .map((paragraph) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155">${escapeHtml(paragraph)}</p>`)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="${locale}">
<body style="margin:0;padding:24px;background:#F1F5F9;font-family:Inter,Segoe UI,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:8px">
    <tr><td style="padding:20px 24px;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:600;color:#1D4ED8">${escapeHtml(brand)}</td></tr>
    <tr><td style="padding:24px">
      <h1 style="margin:0 0 16px;font-size:18px;color:#0F172A">${escapeHtml(heading)}</h1>
      ${body}
      <p style="margin:20px 0 0"><a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:10px 18px;background:#1D4ED8;color:#FFFFFF;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600">${escapeHtml(actionLabel)}</a></p>
      <p style="margin:16px 0 0;font-size:12px;color:#64748B;word-break:break-all">${escapeHtml(actionUrl)}</p>
    </td></tr>
    <tr><td style="padding:16px 24px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B">${escapeHtml(footer)}</td></tr>
  </table>
</body>
</html>`;

  return { text, html };
}
