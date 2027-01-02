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

// Asas URL untuk pautan dalam emel (PRD v2.23, v2.33). Diambil dari pemboleh ubah persekitaran sahaja,
// bukan header Host permintaan, supaya pautan reset tidak boleh dipalsukan.
// Production Vercel: NEXT_PUBLIC_SITE_URL jika ia alamat sebenar (bukan localhost), jika tidak domain production Vercel.
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") || null;
  if (process.env.VERCEL_ENV === "production") {
    if (configured && !isLocalUrl(configured)) return configured;
    const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    if (productionHost) return `https://${productionHost}`;
  }
  return configured ?? "http://localhost:3000";
}

function isLocalUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  } catch {
    return true;
  }
}
