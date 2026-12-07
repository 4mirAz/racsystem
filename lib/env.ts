// Nilai dibaca bila diperlukan, bukan semasa import, supaya build tidak gagal tanpa .env.local.
// process.env.NEXT_PUBLIC_* ditulis penuh supaya Next.js boleh inline untuk browser.

export function getSupabaseUrl(): string {
  return requireValue("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function getSupabaseAnonKey(): string {
  return requireValue("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

// Server sahaja. Jangan panggil dari kod browser.
export function getServiceRoleKey(): string {
  return requireValue("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function requireValue(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing environment variable: ${name}. See .env.example.`);
  }
  return value;
}
