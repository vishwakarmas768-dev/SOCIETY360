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

  const [{ data: profiles }, { data: memberships }] = await Promise.all([
    supabase.from("user_profiles").select("user_id,email,full_name,phone,account_status,created_at").order("created_at",{ascending:false}).limit(500),
    supabase.from("society_memberships").select("user_id,society_id,role,status,created_at").limit(1000)
  ]);
  const societyMap = new Map((societyRows ?? []).map((s:any)=>[s.id,s.name]));
  const profileMap = new Map((profiles ?? []).map((u:any)=>[u.user_id,u]));
  const userRows = (memberships ?? []).flatMap((m:any)=>{
    const profile:any=profileMap.get(m.user_id);
    if (!profile) return [];
    return [{user_id:m.user_id,email:profile.email,full_name:profile.full_name,phone:profile.phone,account_status:profile.account_status,society_id:m.society_id,society_name:societyMap.get(m.society_id) ?? "Unknown society",role:m.role,membership_status:m.status,created_at:m.created_at}];
  });
  return <DashboardClient societies={(societyRows ?? []) as SocietyRecord[]} societyDetails={(societyRows ?? []) as any} userRows={userRows as any} />;
}
