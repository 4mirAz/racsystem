import "server-only";

import { scheduleEmailFlush } from "@/lib/email/outbox";
import { createClient } from "@/lib/supabase/server";

// Proses malas tanpa cron (ARCHITECTURE Section 10): dipanggil di layout sebelum halaman dibaca.
// Dihadkan sekali seminit bagi setiap proses server supaya halaman kekal laju.
const INTERVAL_MS = 60_000;
const STATE_KEY = "__racMaintenanceLastRun";
const globalState = globalThis as typeof globalThis & { [STATE_KEY]?: number };

export async function runMaintenance(): Promise<void> {
  const now = Date.now();
  if (now - (globalState[STATE_KEY] ?? 0) < INTERVAL_MS) return;
  globalState[STATE_KEY] = now;

  const supabase = await createClient();
  const { error } = await supabase.rpc("run_maintenance");
  if (error) {
    // Jangan halang halaman. Cuba semula pada permintaan seterusnya.
    globalState[STATE_KEY] = 0;
    console.error("run_maintenance failed", error.code);
  }
  // PRD v2.23: hantar emel notifikasi dari maintenance (waiting list tamat dan seterusnya)
  // dan emel yang tertinggal dari flush sebelum ini
  scheduleEmailFlush();
}
