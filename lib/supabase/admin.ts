import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getServiceRoleKey, getSupabaseUrl } from "@/lib/env";

// Admin client: bypass RLS. Hanya untuk operasi sistem dalam Server Action
// SELEPAS sesi dan peranan admin disahkan. Jangan import dari Client Component.
export function createAdminClient() {
  return createClient(getSupabaseUrl(), getServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
