"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type SocietyFormState = { error?: string; success?: string };

async function requireSuperAdmin() {
  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { error: "Please sign in again." as const };
  const { data: role, error } = await supabase.from("user_roles").select("role")
    .eq("user_id", userData.user.id).eq("role", "platform_super_admin").maybeSingle();
  if (error || !role) return { error: "Super Admin access required." as const };
  return { supabase, user: userData.user };
}

const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export async function saveSocietyAction(_prev: SocietyFormState, form: FormData): Promise<SocietyFormState> {
  const auth = await requireSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const id = value(form, "id");
  const name = value(form, "name");
  if (!name) return { error: "Society name is required." };

  const payload = {
    name,
    slug: value(form, "slug") || name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Math.random().toString(36).slice(2, 7),
    registration_number: value(form, "registration_number") || null,
    contact_person_name: value(form, "contact_person_name") || null,
    contact_phone: value(form, "contact_phone") || null,
    contact_email: value(form, "contact_email") || null,
    address_line1: value(form, "address_line1") || null,
    address_line2: value(form, "address_line2") || null,
    city: value(form, "city") || null,
    state: value(form, "state") || null,
    postal_code: value(form, "postal_code") || null,
    country: "India",
    service_start_date: value(form, "service_start_date") || null,
    status: value(form, "status") || "onboarding",
    notes: value(form, "notes") || null,
  };

  if (id) {
    const { error } = await auth.supabase.from("societies").update(payload).eq("id", id);
    if (error) return { error: error.message };
    await auth.supabase.from("audit_logs").insert({ actor_user_id: auth.user.id, action: "society.updated", entity_type: "society", entity_id: id, details: { name } });
  } else {
    const { data, error } = await auth.supabase.from("societies").insert({ ...payload, created_by: auth.user.id }).select("id").single();
    if (error) return { error: error.message };
    await auth.supabase.from("audit_logs").insert({ actor_user_id: auth.user.id, action: "society.created", entity_type: "society", entity_id: data.id, details: { name } });
  }
  revalidatePath("/");
  return { success: id ? "Society details updated." : "Society registered successfully." };
}

export async function deleteSocietyAction(id: string): Promise<SocietyFormState> {
  const auth = await requireSuperAdmin();
  if ("error" in auth) return { error: auth.error };
  const { error } = await auth.supabase.from("societies").delete().eq("id", id);
  if (error) return { error: error.message };
  await auth.supabase.from("audit_logs").insert({ actor_user_id: auth.user.id, action: "society.deleted", entity_type: "society", entity_id: id, details: {} });
  revalidatePath("/");
  return { success: "Society deleted." };
}
