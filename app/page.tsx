import { redirect } from "next/navigation";
import DashboardClient, { type SocietyRecord } from "@/components/dashboard-client";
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

  const { data: societyRows, error: societiesError } = await supabase
    .from("societies")
    .select("id,name,slug,registration_number,contact_person_name,contact_phone,contact_email,address_line1,address_line2,city,state,postal_code,status,service_start_date,notes")
    .order("created_at", { ascending: false })
    .limit(100);

  if (societiesError) {
    console.error("Unable to load Society 360 records:", societiesError.message);
  }

  return <DashboardClient societies={(societyRows ?? []) as SocietyRecord[]} societyDetails={(societyRows ?? []) as any} />;
}
