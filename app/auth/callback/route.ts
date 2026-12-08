import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next") ?? "/";
  const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/";

  if (code) {
    const supabase = await createClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (!exchangeError) {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.redirect(new URL("/login?error=Email%20verification%20could%20not%20be%20confirmed", origin));
      }

      // Email invitation acceptance activates pending society memberships.
      // Suspended accounts or memberships are deliberately never reactivated here.
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const secret = process.env.SUPABASE_SECRET_KEY;
      if (!url || !secret) {
        return NextResponse.redirect(new URL("/login?error=Account%20activation%20is%20temporarily%20unavailable", origin));
      }

      const admin = createSupabaseClient(url, secret, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: profile, error: profileError } = await admin
        .from("user_profiles")
        .select("account_status")
        .eq("user_id", user.id)
        .maybeSingle();

      if (profileError || !profile || profile.account_status !== "active") {
        return NextResponse.redirect(new URL("/login?error=Your%20account%20is%20inactive.%20Contact%20your%20society%20administrator", origin));
      }

      const { error: membershipError } = await admin
        .from("society_memberships")
        .update({ status: "active", joined_at: new Date().toISOString() })
        .eq("user_id", user.id)
        .eq("status", "invited");

      if (membershipError) {
        return NextResponse.redirect(new URL("/login?error=Society%20access%20could%20not%20be%20activated", origin));
      }

      return NextResponse.redirect(new URL(next, origin));
    }
  }

  return NextResponse.redirect(new URL("/login?error=Invitation%20link%20is%20invalid%20or%20expired", origin));
}
