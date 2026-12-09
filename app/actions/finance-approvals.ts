"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function requireSuperAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Platform Super Admin permission required.");
  return { supabase, user };
}

export async function createApprovalRequest(formData: FormData) {
  const { supabase, user } = await requireSuperAdmin();
  const society_id = String(formData.get("society_id") ?? "");
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  if (!society_id || !category || !description || !Number.isFinite(amount) || amount <= 0) throw new Error("Enter society, expense category, description and a valid amount.");
  const title = category + ": " + description;
  const { data, error } = await supabase.from("society_approvals").insert({ society_id, request_type: "expense", title, amount, requested_by: user.id, status: "pending" }).select("id").single();
  if (error) throw new Error(error.message);
  await supabase.from("audit_logs").insert({ actor_user_id: user.id, action: "create_approval_request", entity_type: "society_approval", entity_id: data.id, details: { society_id, amount, category } });
  revalidatePath("/admin/operations");
}

export async function decideApproval(formData: FormData) {
  const { supabase } = await requireSuperAdmin();
  const id = String(formData.get("approval_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("decision_note") ?? "").trim();
  if (!id || !["approved","rejected"].includes(decision)) throw new Error("Invalid approval decision.");
  const { error } = await supabase.rpc("decide_society_expense_approval", {
    p_approval_id: id,
    p_decision: decision,
    p_decision_note: note || null
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/operations");
}

export async function createIncomeEntry(formData: FormData) {
  const { supabase, user } = await requireSuperAdmin();
  const society_id = String(formData.get("society_id") ?? "");
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  const entry_date = String(formData.get("entry_date") ?? new Date().toISOString().slice(0,10));
  if (!society_id || !category || !Number.isFinite(amount) || amount <= 0) throw new Error("Enter valid income details.");
  const { data, error } = await supabase.from("society_financial_entries").insert({ society_id, entry_type: "income", entry_date, category, description: description || null, amount, reference_number: String(formData.get("reference_number") ?? "").trim() || null }).select("id").single();
  if (error) throw new Error(error.message);
  await supabase.from("audit_logs").insert({ actor_user_id: user.id, action: "record_income", entity_type: "society_financial_entry", entity_id: data.id, details: { society_id, amount, category } });
  revalidatePath("/admin/operations");
}
