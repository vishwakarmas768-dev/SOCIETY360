import { redirect } from "next/navigation";
import DashboardClient from "@/components/dashboard-client";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims?.sub) redirect("/login");

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", claimsData.claims.sub)
    .eq("role", "platform_super_admin")
    .maybeSingle();

  if (roleError || !role) redirect("/login?error=Super%20Admin%20access%20required");

  return <DashboardClient />;
}
