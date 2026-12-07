"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/login?error=Please%20enter%20your%20email%20and%20password");
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

  if (signInError) {
    redirect("/login?error=Invalid%20email%20or%20password");
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    await supabase.auth.signOut();
    redirect("/login?error=Unable%20to%20verify%20your%20account");
  }

  const { data: role, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id)
    .eq("role", "platform_super_admin")
    .maybeSingle();

  if (roleError) {
    await supabase.auth.signOut();
    redirect("/login?error=Unable%20to%20verify%20account%20permissions");
  }
  if (role) redirect("/");

  const { data: profile } = await supabase.from("user_profiles").select("account_status")
    .eq("user_id", userData.user.id).maybeSingle();
  const { data: membership } = await supabase.from("society_memberships").select("id")
    .eq("user_id", userData.user.id).eq("status", "active").limit(1).maybeSingle();
  if (!profile || profile.account_status !== "active" || !membership) {
    await supabase.auth.signOut();
    redirect("/login?error=Your%20account%20or%20society%20access%20is%20not%20active");
  }
  redirect("/portal");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
