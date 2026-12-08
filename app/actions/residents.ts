"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function addResidentAction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const societyId = String(formData.get("society_id") ?? "");
  const fullName = String(formData.get("full_name") ?? "").trim();
  const flatNumber = String(formData.get("flat_number") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!societyId || !fullName || !flatNumber) redirect("/portal/members?error=Name%2C%20flat%20number%20and%20society%20are%20required");
  const { data: membership } = await supabase.from("society_memberships")
    .select("id").eq("user_id", user.id).eq("society_id", societyId)
    .eq("role", "society_admin").eq("status", "active").maybeSingle();
  if (!membership) redirect("/portal?error=Society%20Admin%20access%20required");
  const { error } = await supabase.from("society_residents").insert({
    society_id: societyId, full_name: fullName, flat_number: flatNumber,
    phone: phone || null, email: email || null, created_by: user.id
  });
  if (error) {
    const message = error.code === "23505" ? "This%20flat%20number%20is%20already%20registered" : encodeURIComponent(error.message);
    redirect("/portal/members?error=" + message);
  }
  revalidatePath("/portal/members");
  redirect("/portal/members?success=Member%20added%20successfully");
}
