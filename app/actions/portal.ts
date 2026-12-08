"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function submitComplaint(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const societyId = String(formData.get("society_id") ?? "");
  const subject = String(formData.get("subject") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const category = String(formData.get("category") ?? "General").trim();

  if (!societyId || subject.length < 3 || description.length < 10) {
    redirect("/portal?error=Please%20complete%20the%20complaint%20form");
  }

  const { data: membership } = await supabase
    .from("society_memberships").select("id")
    .eq("society_id", societyId).eq("user_id", user.id).eq("status", "active").maybeSingle();

  if (!membership) redirect("/portal?error=Society%20access%20could%20not%20be%20verified");

  const { error } = await supabase.from("society_complaints").insert({
    society_id: societyId, raised_by: user.id, subject, description, category, status: "open"
  });
  if (error) redirect("/portal?error=Unable%20to%20submit%20complaint");
  revalidatePath("/portal");
  redirect("/portal?success=Complaint%20submitted%20successfully");
}
