import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

// PRD v2.23: emel dihantar oleh server melalui SMTP (Gmail App Password).
// Nilai dalam .env.local dan Vercel sahaja. Tanpa SMTP_USER dan SMTP_PASS, emel dilangkau.

type EmailConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
  testInbox: string | null;
};

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

function readConfig(): EmailConfig | null {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, "");
  if (!user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 465);
  return {
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port: Number.isInteger(port) && port > 0 ? port : 465,
    user,
    pass,
    from: process.env.EMAIL_FROM?.trim() || user,
    testInbox: process.env.EMAIL_TEST_INBOX?.trim() || null,
  };
}

export function isEmailConfigured(): boolean {
  return readConfig() !== null;
}

const TRANSPORT_KEY = "__racMailTransport";
const globalState = globalThis as typeof globalThis & { [TRANSPORT_KEY]?: Transporter };

function getTransport(config: EmailConfig): Transporter {
  globalState[TRANSPORT_KEY] ??= nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.pass },
  });
  return globalState[TRANSPORT_KEY];
}

// Pulang false jika SMTP belum disetkan atau penghantaran gagal (true juga bila emel demo sengaja dilangkau). Tidak pernah throw,
// supaya kegagalan emel tidak membatalkan tindakan pengguna.
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const config = readConfig();
  if (!config) return false;

  // PRD v2.33: akaun demo *.demo@rac.gov.my bukan peti emel sebenar, jadi emelnya dihala ke
  // EMAIL_TEST_INBOX. Pengguna lain sentiasa terima emel di alamat sebenar.
  // Penerima asal ditulis dalam badan emel (bukan dalam log).
  const redirected = isDemoRecipient(message.to);
  if (redirected && config.testInbox === null) {
    // Tiada peti ujian: jangan hantar ke alamat demo. Pulang true supaya outbox tidak cuba semula.
    return true;
  }
  const to = redirected ? config.testInbox! : message.to;
  const note = redirected ? `[TEST] To: ${message.to}\n\n` : "";
  const htmlNote = redirected
    ? `<p style="margin:0 0 16px;padding:8px 12px;background:#FEF3C7;color:#92400E;font-size:12px;border-radius:6px">[TEST] To: ${escapeHtml(message.to)}</p>`
    : "";

  try {
    await getTransport(config).sendMail({
      from: config.from,
      to,
      subject: redirected ? `[TEST] ${message.subject}` : message.subject,
      text: note + message.text,
      html: htmlNote + message.html,
    });
    return true;
  } catch (error) {
    // Jangan log alamat emel atau kata laluan (AGENTS.md Section 6)
    const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
    console.error("sendEmail failed", code);
    return false;
  }
}

const DEMO_EMAIL_SUFFIX = ".demo@rac.gov.my";

export function isDemoRecipient(email: string): boolean {
  return email.trim().toLowerCase().endsWith(DEMO_EMAIL_SUFFIX);
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
