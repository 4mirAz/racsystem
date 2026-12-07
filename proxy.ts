import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

// Segarkan sesi Supabase pada setiap request supaya token tidak luput semasa guna.
// Redirect ke /login dan semakan peranan dibuat dalam layout dan Server Action (ARCHITECTURE Section 6),
// bukan di sini.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Mod pratonton: Supabase belum dipasang
  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // Header cache dari Supabase supaya respons bersesi tidak disimpan oleh CDN
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Jangan letak kod lain antara createServerClient dan getClaims: sesi boleh tersasar
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Semua laluan kecuali fail statik dan imej
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
