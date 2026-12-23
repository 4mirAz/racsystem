import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { RECOVERY_COOKIE, RECOVERY_COOKIE_MAX_AGE_SECONDS } from "@/lib/password-reset";
import { createClient } from "@/lib/supabase/server";

// FR1.9 (PRD v2.23): pautan dalam emel reset. Sahkan token sekali guna, set sesi (cookie) dan
// bawa ke /reset-password. Token luput, sudah diguna atau tidak sah ke /forgot-password?error=link.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");

  if (tokenHash && type === "recovery") {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    if (!error && data.user) {
      (await cookies()).set(RECOVERY_COOKIE, data.user.id, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: RECOVERY_COOKIE_MAX_AGE_SECONDS,
      });
      redirect("/reset-password");
    }
  }

  redirect("/forgot-password?error=link");
}
