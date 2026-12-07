import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/env";

// Browser client: baca ringan dan Realtime notifikasi sahaja.
// Jangan guna untuk mutasi. Mutasi mesti melalui Server Action dalam actions/.
export function createClient() {
  return createBrowserClient(getSupabaseUrl(), getSupabaseAnonKey());
}
