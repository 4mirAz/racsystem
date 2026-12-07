import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/env";

// Server client: untuk Server Component dan Server Action. Ikut RLS melalui sesi pengguna.
// Cipta client baharu bagi setiap request.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Dipanggil dari Server Component: cookie tidak boleh ditulis di sini.
          // Sesi disegarkan oleh proxy, jadi selamat diabaikan.
        }
      },
    },
  });
}
