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
  if (!societyId || subject.length < 3 || description.length < 10) redirect("/portal?error=Please%20complete%20the%20complaint%20form");

  const { data: membership } = await supabase.from("society_memberships").select("id")
    .eq("society_id", societyId).eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (!membership) redirect("/portal?error=Society%20access%20could%20not%20be%20verified");

  const { error } = await supabase.from("society_complaints").insert({
    society_id: societyId, raised_by: user.id, subject, description, category, status: "open"
  });
  if (error) redirect("/portal?error=Unable%20to%20submit%20complaint");
  revalidatePath("/portal");
  redirect("/portal?success=Complaint%20submitted%20successfully");
}

export async function uploadMemberDocument(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const societyId = String(formData.get("society_id") ?? "");
  const documentName = String(formData.get("document_name") ?? "").trim().slice(0, 120);
  const documentType = String(formData.get("document_type") ?? "Other").trim().slice(0, 40);
  const file = formData.get("document");
  if (!societyId || !documentName || !(file instanceof File) || file.size === 0) {
    redirect("/portal?error=Please%20select%20a%20document%20and%20enter%20its%20name");
  }
  if (file.size > 10 * 1024 * 1024 || !["application/pdf", "image/jpeg", "image/png"].includes(file.type)) {
    redirect("/portal?error=Only%20PDF%2C%20JPG%20or%20PNG%20files%20up%20to%2010MB%20are%20allowed");
  }
  const { data: membership } = await supabase.from("society_memberships").select("id")
    .eq("society_id", societyId).eq("user_id", user.id).eq("status", "active").maybeSingle();
  if (!membership) redirect("/portal?error=Society%20access%20could%20not%20be%20verified");

  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
  const path = `${societyId}/${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from("society-member-documents").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) redirect("/portal?error=Document%20upload%20failed.%20Please%20try%20again");

  const { error: insertError } = await supabase.from("member_documents").insert({
    society_id: societyId, user_id: user.id, document_name: documentName, document_type: documentType, storage_path: path
  });
  if (insertError) {
    await supabase.storage.from("society-member-documents").remove([path]);
    redirect("/portal?error=Could%20not%20save%20document%20record");
  }
  revalidatePath("/portal");
  redirect("/portal?success=Document%20uploaded%20successfully");
}

export async function updateMemberProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const fullName = String(formData.get("full_name") ?? "").trim().replace(/\s+/g, " ");
  const phone = String(formData.get("phone") ?? "").trim();
  if (fullName.length < 2 || fullName.length > 100) redirect("/portal?error=Please%20enter%20your%20full%20name");
  if (phone && !/^[+0-9()\-\s]{7,20}$/.test(phone)) redirect("/portal?error=Please%20enter%20a%20valid%20mobile%20number");

  const { error } = await supabase.from("user_profiles").upsert({ user_id: user.id, full_name: fullName, email: user.email, phone: phone || null, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) redirect("/portal?error=Unable%20to%20update%20profile");
  revalidatePath("/portal");
  redirect("/portal?success=Profile%20updated%20successfully");
}

export async function markNotificationRead(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const notificationId = String(formData.get("notification_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(notificationId)) redirect("/portal?error=Invalid%20notification");
  const { error } = await supabase.rpc("mark_society_notification_read", { p_notification_id: notificationId });
  if (error) redirect("/portal?error=Unable%20to%20update%20notification");
  revalidatePath("/portal");
  redirect("/portal?success=Notification%20marked%20as%20read");
}
