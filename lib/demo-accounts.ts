import "server-only";

import { z } from "zod";

import { ROLES } from "@/lib/constants";
import { isRacEmail } from "@/lib/validations";

// PRD v2.18: senarai akaun demo untuk /login, dari pemboleh ubah persekitaran DEMO_ACCOUNTS
// (diisi oleh `npm run dev:accounts create`). Tiada akaun atau kata laluan dalam kod.
// Kosong atau tidak sah: senarai tidak dipapar.
// PRD v2.33: hanya semasa development (`npm run dev`). Build production tidak pernah pulangkan
// senarai ini, jadi kata laluan tidak masuk ke HTML atau payload /login walaupun DEMO_ACCOUNTS diisi.
const demoAccountSchema = z.object({
  role: z.enum(ROLES),
  email: z.string().refine(isRacEmail),
  password: z.string().min(8).max(200),
});

export type DemoAccount = z.infer<typeof demoAccountSchema>;

export function listDemoAccounts(): DemoAccount[] {
  if (process.env.NODE_ENV !== "development") return [];
  // Petikan pembalut dari .env.local ('[...]' atau "[...]") dibuang jika tersalin sekali ke Vercel
  const raw = process.env.DEMO_ACCOUNTS?.trim().replace(/^(['"])([\s\S]*)\1$/, "$2").trim();
  if (!raw) return [];
  try {
    const parsed = z.array(demoAccountSchema).max(10).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
