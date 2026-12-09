import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ComplaintsClient from "@/components/complaints-client";

export const dynamic = "force-dynamic";

export default async function ComplaintsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) redirect("/");

  const [complaintsResult, requestsResult, societiesResult] = await Promise.all([
    supabase.from("society_complaints").select("id,society_id,subject,description,category,status,admin_response,created_at,raised_by").order("created_at", { ascending: false }).limit(250),
    supabase.from("society_service_requests").select("id,society_id,request_number,title,description,category,priority,status,due_date,created_at,raised_by").order("created_at", { ascending: false }).limit(250),
    supabase.from("societies").select("id,name").order("name")
  ]);
  const complaints = complaintsResult.data ?? [];
  const requests = requestsResult.data ?? [];
  const societies = societiesResult.data ?? [];
  const userIds = [...new Set([...complaints.map(x => x.raised_by), ...requests.map(x => x.raised_by)].filter((x): x is string => Boolean(x)))];
  const { data: profiles } = userIds.length
    ? await supabase.from("user_profiles").select("user_id,full_name,email").in("user_id", userIds)
    : { data: [] };
  return <ComplaintsClient complaints={complaints} requests={requests} societies={societies} profiles={profiles ?? []} />;
}
