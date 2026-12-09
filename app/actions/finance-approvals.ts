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
  const { supabase, user } = await requireSuperAdmin();
  const id = String(formData.get("approval_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("decision_note") ?? "").trim();
  if (!id || !["approved","rejected"].includes(decision)) throw new Error("Invalid approval decision.");
  const { data: approval, error: readError } = await supabase.from("society_approvals").select("id,society_id,request_type,title,amount,status").eq("id", id).single();
  if (readError || !approval) throw new Error("Approval request not found.");
  if (approval.status !== "pending") throw new Error("This request has already been decided.");
  const { error } = await supabase.from("society_approvals").update({ status: decision, decision_by: user.id, decision_note: note || null, decided_at: new Date().toISOString() }).eq("id", id).eq("status", "pending");
  if (error) throw new Error(error.message);
  if (decision === "approved" && approval.request_type === "expense") {
    const title = String(approval.title ?? "");
    const split = title.indexOf(":");
    const category = split > -1 ? title.slice(0, split).trim() : "Approved expense";
    const description = split > -1 ? title.slice(split + 1).trim() : title;
    const { error: financeError } = await supabase.from("society_financial_entries").insert({ society_id: approval.society_id, entry_type: "expense", entry_date: new Date().toISOString().slice(0,10), category, description, amount: approval.amount, reference_number: "APR-" + approval.id });
    if (financeError) throw new Error("Approval saved, but finance entry failed: " + financeError.message);
  }
  await supabase.from("audit_logs").insert({ actor_user_id: user.id, action: decision + "_approval", entity_type: "society_approval", entity_id: id, details: { decision_note: note } });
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
