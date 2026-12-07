import { type NextRequest, NextResponse } from "next/server";

import { completeSignIn } from "@/lib/auth-session";
import { homePathFor } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import { isRacEmail } from "@/lib/validations";

// Pautan sekali guna dari scripts/dev/test-accounts.mjs (PRD v2.12). Development sahaja.
// Log masuk biasa guna emel dan kata laluan di /login (PRD v2.16), bukan laluan ini.
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return redirectToLogin(request, "signin");
  }
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (!tokenHash) {
    return redirectToLogin(request, "signin");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  if (error || !data.user) {
    return redirectToLogin(request, "signin");
  }
  // FR1.3 / BR1
  if (!isRacEmail(data.user.email)) {
    await supabase.auth.signOut();
    return redirectToLogin(request, "domain");
  }

  const role = await completeSignIn(supabase, data.user.id);
  if (!role) {
    return redirectToLogin(request, "signin");
  }
  // FR1.5: Staff ke /calendar, Admin ke /reports
  return NextResponse.redirect(new URL(homePathFor(role), request.url));
}

function redirectToLogin(request: NextRequest, reason: "domain" | "signin") {
  return NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
}
