"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

export type UserActionState = { error?: string; success?: string; temporaryPassword?: string };

async function requireSuperAdmin() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: "Please sign in again." as const };
  const { data: role } = await supabase.from("user_roles").select("role")
    .eq("user_id", data.user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) return { error: "Super Admin access required." as const };
  return { supabase, user: data.user };
}

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("SUPABASE_SECRET_KEY is not configured in Vercel Preview environment.");
  return createSupabaseClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false } });
}
const val = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function createSocietyUserAction(_prev: UserActionState, form: FormData): Promise<UserActionState> {
  const auth = await requireSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const email = val(form,"email").toLowerCase();
  const fullName = val(form,"full_name");
  const phone = val(form,"phone");
  const societyId = val(form,"society_id");
  const role = val(form,"role");
  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || !fullName || !societyId || !["society_admin","committee_member","member"].includes(role))
    return { error: "Please provide a name, valid email, society and role." };
  if (phone && !/^[6-9]\\d{9}$/.test(phone))
    return { error: "Please enter a valid 10-digit Indian mobile number." };
  try {
    const admin = adminClient();
    const { data: society, error: societyError } = await admin.from("societies")
      .select("id").eq("id", societyId).maybeSingle();
    if (societyError || !society)
      return { error: "Selected society was not found. Refresh the page and try again." };
    const redirectTo = `${process.env.NEXT_PUBLIC_SITE_URL || "https://society360.vercel.app"}/auth/callback?next=/set-password`;
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName, phone },
      redirectTo
    });
    if (error || !data.user) return { error: error?.message || "Invitation could not be created." };
    const userId = data.user.id;
    const { error: profileError } = await admin.from("user_profiles").upsert({
      user_id: userId, email, full_name: fullName, phone: phone || null, account_status: "active"
    }, { onConflict: "user_id" });
    if (profileError) {
      await admin.auth.admin.deleteUser(userId);
      return { error: profileError.message };
    }
    const { error: membershipError } = await admin.from("society_memberships").insert({
      society_id: societyId, user_id: userId, role, status: "invited"
    });
    if (membershipError) {
      await admin.auth.admin.deleteUser(userId);
      return { error: membershipError.message };
    }
    await admin.from("audit_logs").insert({
      actor_user_id: auth.user.id, action: "user.invited", entity_type: "user",
      entity_id: userId, details: { email, society_id: societyId, role }
    });
    revalidatePath("/");
    return { success: `Invitation sent to ${email}. User must accept the email invitation before sign-in.` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Unable to create user." };
  }
}

export async function updateUserAccessAction(_prev: UserActionState, form: FormData): Promise<UserActionState> {
  const auth = await requireSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const userId = val(form,"user_id");
  const societyId = val(form,"society_id");
  const membershipStatus = val(form,"membership_status");
  const accountStatus = val(form,"account_status");
  if (!userId || !societyId || !["invited","active","suspended"].includes(membershipStatus) ||
      !["active","suspended"].includes(accountStatus)) return { error: "Invalid access update." };
  try {
    const admin = adminClient();
    const { error: profileError } = await admin.from("user_profiles")
      .update({ account_status: accountStatus }).eq("user_id",userId);
    if (profileError) return { error: profileError.message };
    const { error: memberError } = await admin.from("society_memberships")
      .update({ status: membershipStatus, joined_at: membershipStatus === "active" ? new Date().toISOString() : null })
      .eq("user_id",userId).eq("society_id",societyId);
    if (memberError) return { error: memberError.message };
    const { error: authError } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: accountStatus === "suspended" ? "876000h" : "none"
    });
    if (authError) return { error: authError.message };
    await admin.from("audit_logs").insert({
      actor_user_id: auth.user.id, action: "user.access_updated", entity_type: "user",
      entity_id: userId, details: { society_id: societyId, membership_status: membershipStatus, account_status: accountStatus }
    });
    revalidatePath("/");
    return { success: "User access updated." };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Unable to update user access." };
  }
}


export async function setTemporaryPasswordAction(_prev: UserActionState, form: FormData): Promise<UserActionState> {
  const auth = await requireSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const userId = val(form, "user_id");
  if (!userId) return { error: "User not found." };
  try {
    const admin = adminClient();
    const temporaryPassword = `S360@${randomBytes(9).toString("base64url")}9a`;
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: temporaryPassword,
      email_confirm: true
    });
    if (error) return { error: error.message };
    await admin.from("audit_logs").insert({
      actor_user_id: auth.user.id,
      action: "user.temporary_password_set",
      entity_type: "user",
      entity_id: userId,
      details: { password_reset: true }
    });
    revalidatePath("/");
    return { success: "Temporary password generated. Share it securely and ask the user to change it after signing in.", temporaryPassword };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Unable to set temporary password." };
  }
}
