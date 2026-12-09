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


export async function createSocietySubscription(formData: FormData) {
  const { supabase, user } = await requireSuperAdmin();
  const society_id = String(formData.get("society_id") ?? "");
  const plan_name = String(formData.get("plan_name") ?? "").trim();
  const billing_cycle = String(formData.get("billing_cycle") ?? "annual");
  const base_amount = Number(formData.get("base_amount") ?? 0);
  const commission_rate = Number(formData.get("commission_rate") ?? 15);
  const start_date = String(formData.get("start_date") ?? "");
  const end_date = String(formData.get("end_date") ?? "") || null;
  const status = String(formData.get("status") ?? "active");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
  if (!society_id || !plan_name || !validDate(start_date) || (end_date && !validDate(end_date)) ||
      (end_date && end_date < start_date) || !["monthly","quarterly","annual"].includes(billing_cycle) ||
      !Number.isFinite(base_amount) || base_amount < 0 || !Number.isFinite(commission_rate) ||
      commission_rate < 0 || commission_rate > 100 || !["trial","active","past_due","cancelled"].includes(status)) {
    throw new Error("Enter valid subscription details, dates, amount, billing cycle and commission rate (0–100%).");
  }
  const { error } = await supabase.rpc("create_society_subscription_with_audit", {
    p_society_id: society_id, p_plan_name: plan_name, p_billing_cycle: billing_cycle,
    p_base_amount: base_amount, p_commission_rate: commission_rate, p_start_date: start_date,
    p_end_date: end_date, p_status: status, p_notes: notes
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/operations");
  revalidatePath("/");
}


export async function updateSocietySubscriptionStatus(formData: FormData) {
  const { supabase } = await requireSuperAdmin();
  const subscription_id = String(formData.get("subscription_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!subscription_id || !["trial", "active", "past_due", "cancelled"].includes(status)) {
    throw new Error("Select a valid subscription and status.");
  }
  const { error } = await supabase.rpc("update_society_subscription_status", {
    p_subscription_id: subscription_id,
    p_status: status
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/operations");
  revalidatePath("/");
}


export async function createMonthlyMaintenanceBills(formData: FormData) {
  const { supabase, user } = await requireSuperAdmin();
  const society_id = String(formData.get("society_id") ?? "");
  const billing_month = String(formData.get("billing_month") ?? "");
  const amount = Number(formData.get("amount") ?? 0);
  const due_date = String(formData.get("due_date") ?? "") || null;
  const description = String(formData.get("description") ?? "").trim() || "Monthly maintenance";
  if (!society_id || !/^\d{4}-\d{2}$/.test(billing_month) || !Number.isFinite(amount) || amount <= 0) {
    throw new Error("Select society, billing month and a valid maintenance amount.");
  }
  const monthDate = billing_month + "-01";
  const { data: members, error: memberError } = await supabase
    .from("society_memberships").select("id").eq("society_id", society_id).eq("status", "active");
  if (memberError) throw new Error(memberError.message);
  if (!members?.length) throw new Error("No active member accounts found for this society.");
  const rows = members.map(m => ({
    society_id, membership_id: m.id, billing_month: monthDate, amount, due_date, description,
    bill_number: "MNT-" + billing_month.replace("-", "") + "-" + m.id.replaceAll("-", "").slice(-8).toUpperCase(),
    status: "unpaid"
  }));
  const { data: inserted, error: insertError } = await supabase
    .from("maintenance_bills")
    .upsert(rows, { onConflict: "society_id,membership_id,billing_month", ignoreDuplicates: true })
    .select("id");
  if (insertError) throw new Error(insertError.message);
  const createdCount = inserted?.length ?? 0;
  if (!createdCount) throw new Error("Bills already exist for all active members for this month.");
  await supabase.from("audit_logs").insert({
    actor_user_id: user.id, action: "generate_monthly_maintenance_bills",
    entity_type: "maintenance_bill_batch", details: { society_id, billing_month: monthDate, amount, created_count: createdCount }
  });
  revalidatePath("/admin/operations");
  revalidatePath("/portal");
}

export async function recordMaintenancePayment(formData: FormData) {
  const { supabase } = await requireSuperAdmin();
  const bill_id = String(formData.get("bill_id") ?? "");
  const amount = Number(formData.get("amount") ?? 0);
  const payment_date = String(formData.get("payment_date") ?? new Date().toISOString().slice(0,10));
  const payment_method = String(formData.get("payment_method") ?? "bank_transfer");
  const transaction_reference = String(formData.get("transaction_reference") ?? "").trim() || null;
  if (!bill_id || !Number.isFinite(amount) || amount <= 0) throw new Error("Select a bill and enter a valid payment amount.");
  const { error } = await supabase.rpc("record_society_maintenance_payment", {
    p_bill_id: bill_id, p_amount: amount, p_payment_date: payment_date,
    p_payment_method: payment_method, p_transaction_reference: transaction_reference
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/operations");
  revalidatePath("/portal");
}

export async function updateServiceRequestStatus(formData: FormData) {
  const { supabase, user } = await requireSuperAdmin();
  const id = String(formData.get("request_id") ?? "");
  const status = String(formData.get("status") ?? "");
  const assigned_to = String(formData.get("assigned_to") ?? "") || null;
  const vendor_id = String(formData.get("vendor_id") ?? "") || null;
  const allowed = ["open", "in_progress", "on_hold", "resolved", "closed"];
  if (!id || !allowed.includes(status)) throw new Error("Invalid service request update.");
  const { data: request, error: readError } = await supabase.from("society_service_requests")
    .select("id,society_id").eq("id", id).single();
  if (readError || !request) throw new Error(readError?.message ?? "Service request not found.");
  if (assigned_to) {
    const { data: employee, error } = await supabase.from("society_employees").select("id").eq("id", assigned_to).eq("society_id", request.society_id).maybeSingle();
    if (error || !employee) throw new Error("Selected employee does not belong to this society.");
  }
  if (vendor_id) {
    const { data: vendor, error } = await supabase.from("society_vendors").select("id").eq("id", vendor_id).eq("society_id", request.society_id).maybeSingle();
    if (error || !vendor) throw new Error("Selected vendor does not belong to this society.");
  }
  const { error } = await supabase.from("society_service_requests")
    .update({ status, assigned_to, vendor_id, resolved_at: ["resolved", "closed"].includes(status) ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  const { error: auditError } = await supabase.from("audit_logs").insert({
    actor_user_id: user.id, action: "update_service_request_assignment_status", entity_type: "society_service_request",
    entity_id: id, details: { society_id: request.society_id, status, assigned_to, vendor_id }
  });
  if (auditError) throw new Error(auditError.message);
  revalidatePath("/admin/operations");
  revalidatePath("/portal");
}


export async function linkResidentAccount(formData: FormData) {
  const { supabase } = await requireSuperAdmin();
  const resident_id = String(formData.get("resident_id") ?? "");
  const email = String(formData.get("email") ?? "").trim();
  if (!resident_id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Select a resident and enter a valid registered email.");
  }
  const { error } = await supabase.rpc("link_society_resident_to_account", {
    p_resident_id: resident_id,
    p_email: email
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/operations");
  revalidatePath("/portal");
}
