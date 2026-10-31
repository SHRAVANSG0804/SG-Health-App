import { type NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// Handles the link in the Supabase confirmation email.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const supabase = await createClient();

  let error = null;
  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (token_hash && type) {
    ({ error } = await supabase.auth.verifyOtp({ type, token_hash }));
  }
  if (error || (!code && !token_hash)) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error?.message ?? "Invalid confirmation link")}`);
  }
  return NextResponse.redirect(`${origin}/profile?welcome=1`);
}
