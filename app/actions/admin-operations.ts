"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createAdminRecord(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Only Platform Super Admin can create records.");

  const kind = String(formData.get("kind") ?? "");
  const society_id = String(formData.get("society_id") ?? "");
  if (!society_id) throw new Error("Select a society.");

  let table: string;
  let payload: Record<string, unknown>;
  let entity: string;
  if (kind === "unit") {
    const unit_number = String(formData.get("unit_number") ?? "").trim();
    if (!unit_number) throw new Error("Unit number is required.");
    table = "society_units"; entity = "society_unit";
    payload = { society_id, unit_number, building_name: String(formData.get("building_name") ?? "").trim() || null, floor_number: String(formData.get("floor_number") ?? "").trim() || null, unit_type: String(formData.get("unit_type") ?? "residential"), area_sqft: Number(formData.get("area_sqft") ?? 0), occupancy_status: String(formData.get("occupancy_status") ?? "occupied") };
  } else if (kind === "resident") {
    const full_name = String(formData.get("full_name") ?? "").trim();
    const flat_number = String(formData.get("flat_number") ?? "").trim();
    if (!full_name || !flat_number) throw new Error("Resident name and flat number are required.");
    table = "society_residents"; entity = "society_resident";
    payload = { society_id, full_name, flat_number, phone: String(formData.get("phone") ?? "").trim() || null, email: String(formData.get("email") ?? "").trim() || null, status: "active", created_by: user.id };
  } else if (kind === "vendor") {
    const vendor_name = String(formData.get("vendor_name") ?? "").trim();
    if (!vendor_name) throw new Error("Vendor name is required.");
    table = "society_vendors"; entity = "society_vendor";
    payload = { society_id, vendor_name, service_category: String(formData.get("service_category") ?? "Other"), contact_person: String(formData.get("contact_person") ?? "").trim() || null, phone: String(formData.get("phone") ?? "").trim() || null, email: String(formData.get("email") ?? "").trim() || null, status: "active", created_by: user.id };
  } else if (kind === "employee") {
    const full_name = String(formData.get("full_name") ?? "").trim();
    if (!full_name) throw new Error("Employee name is required.");
    table = "society_employees"; entity = "society_employee";
    payload = { society_id, full_name, employee_code: String(formData.get("employee_code") ?? "").trim() || null, designation: String(formData.get("designation") ?? "").trim() || null, phone: String(formData.get("phone") ?? "").trim() || null, email: String(formData.get("email") ?? "").trim() || null, joining_date: String(formData.get("joining_date") ?? "") || null, monthly_salary: Number(formData.get("monthly_salary") ?? 0), status: "active" };
    if (!Number.isFinite(Number(payload.monthly_salary)) || Number(payload.monthly_salary) < 0) throw new Error("Enter a valid non-negative monthly salary.");
  } else if (kind === "notice") {
    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (!title || !body) throw new Error("Notice title and message are required.");
    table = "society_notices"; entity = "society_notice";
    payload = { society_id, title, body, published_at: new Date().toISOString(), created_by: user.id };
  } else if (kind === "budget") {
    const category = String(formData.get("category") ?? "").trim();
    const amount = Number(formData.get("budget_amount") ?? 0);
    if (!category || !Number.isFinite(amount) || amount <= 0) throw new Error("Enter a valid budget category and amount.");
    table = "society_budgets"; entity = "society_budget";
    payload = { society_id, category, budget_amount: amount, financial_year: String(formData.get("financial_year") ?? "2026-27"), approved_by: user.id };
  } else {
    throw new Error("Unknown record type.");
  }

  if (kind === "notice") {
    const { error: noticeError } = await supabase.rpc("publish_society_notice_with_notifications", {
      p_society_id: society_id,
      p_title: String(payload.title),
      p_body: String(payload.body)
    });
    if (noticeError) throw new Error(noticeError.message);
  } else {
    const { data, error } = await supabase.from(table).insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id: user.id, action: "create", entity_type: entity, entity_id: data.id, details: { society_id, source: "platform_operations_console" } });
    if (auditError) throw new Error("Record created, but audit logging failed: " + auditError.message);
  }
  revalidatePath("/admin/operations");
  revalidatePath("/");
}

export async function uploadSocietyDocument(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Platform Super Admin permission required.");
  const society_id = String(formData.get("society_id") ?? "");
  const file = formData.get("file");
  const document_name = String(formData.get("document_name") ?? "").trim();
  const visibility = String(formData.get("visibility") ?? "members");
  if (!society_id || !(file instanceof File) || file.size === 0 || !document_name) throw new Error("Select a society, document name and file.");
  if (!["members", "private"].includes(visibility)) throw new Error("Invalid document visibility.");
  if (file.size > 10 * 1024 * 1024 || !["application/pdf", "image/jpeg", "image/png"].includes(file.type)) throw new Error("Only PDF, JPG or PNG files up to 10 MB are allowed.");
  const { data: society } = await supabase.from("societies").select("id").eq("id", society_id).maybeSingle();
  if (!society) throw new Error("Society not found.");
  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/jpeg" ? "jpg" : "png";
  const storage_path = society_id + "/" + crypto.randomUUID() + "." + ext;
  const { error: uploadError } = await supabase.storage.from("society-documents").upload(storage_path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw new Error(uploadError.message);
  const { data, error } = await supabase.from("society_documents").insert({ society_id, document_name, document_type: ext.toUpperCase(), storage_path, visibility, uploaded_by: user.id }).select("id").single();
  if (error) {
    await supabase.storage.from("society-documents").remove([storage_path]);
    throw new Error(error.message);
  }
  const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id: user.id, action: "upload_society_document", entity_type: "society_document", entity_id: data.id, details: { society_id, document_name, visibility } });
  if (auditError) throw new Error("Document uploaded, but audit logging failed: " + auditError.message);
  revalidatePath("/admin/operations");
}

export async function decideApproval(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Only Platform Super Admin can decide approvals.");
  const id = String(formData.get("approval_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("decision_note") ?? "").trim();
  if (!id || !["approved", "rejected"].includes(decision)) throw new Error("Invalid approval decision.");
  const { error } = await supabase.rpc("decide_society_expense_approval", {
    p_approval_id: id,
    p_decision: decision,
    p_decision_note: note || null
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/operations");
  revalidatePath("/");
}
 
export async function updateComplaintStatus(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Only Platform Super Admin can update complaints.");
  const id = String(formData.get("complaint_id") ?? "");
  const status = String(formData.get("status") ?? "");
  const response = String(formData.get("admin_response") ?? "").trim();
  if (!id || !["open","in_progress","resolved","closed"].includes(status)) throw new Error("Invalid complaint update.");
  const { data: row, error: readError } = await supabase.from("society_complaints").select("id,society_id,subject,status").eq("id",id).single();
  if (readError || !row) throw new Error(readError?.message ?? "Complaint not found.");
  const { error } = await supabase.from("society_complaints").update({ status, admin_response: response || null, updated_at: new Date().toISOString() }).eq("id",id);
  if (error) throw new Error(error.message);
  const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id:user.id, action:"update_status", entity_type:"society_complaint", entity_id:id, details:{society_id:row.society_id,status,admin_response:response || null} });
  if (auditError) throw new Error("Complaint updated, but audit logging failed: " + auditError.message);
  revalidatePath("/admin/operations");
}

export async function saveEmployeeAttendance(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Platform Super Admin permission required.");
  const employee_id = String(formData.get("employee_id") ?? "");
  const attendance_date = String(formData.get("attendance_date") ?? "");
  const attendance_status = String(formData.get("attendance_status") ?? "");
  const { data: employee } = await supabase.from("society_employees").select("id,society_id").eq("id", employee_id).maybeSingle();
  if (!employee || !/^\d{4}-\d{2}-\d{2}$/.test(attendance_date) || !["present","absent","half_day","leave","holiday"].includes(attendance_status)) throw new Error("Invalid employee attendance details.");
  const { data, error } = await supabase.from("society_employee_attendance").upsert({ society_id: employee.society_id, employee_id, attendance_date, attendance_status, check_in: String(formData.get("check_in") ?? "") || null, check_out: String(formData.get("check_out") ?? "") || null, remarks: String(formData.get("remarks") ?? "").trim() || null, marked_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "employee_id,attendance_date" }).select("id").single();
  if (error) throw new Error(error.message);
  const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id:user.id, action:"save_employee_attendance", entity_type:"society_employee_attendance", entity_id:data.id, details:{ society_id:employee.society_id, employee_id, attendance_date, attendance_status } });
  if (auditError) throw new Error("Attendance saved, but audit logging failed: " + auditError.message);
  revalidatePath("/admin/operations");
}

export async function createEmployeePayroll(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Platform Super Admin permission required.");
  const employee_id = String(formData.get("employee_id") ?? "");
  const payrollMonthInput = String(formData.get("payroll_month") ?? "");
  const payroll_month = payrollMonthInput.length === 7 && payrollMonthInput[4] === "-" ? payrollMonthInput + "-01" : payrollMonthInput;
  const working_days = Number(formData.get("working_days") ?? 0);
  const paid_days = Number(formData.get("paid_days") ?? 0);
  const deductions = Number(formData.get("deductions") ?? 0);
  const { data: employee } = await supabase.from("society_employees").select("id,society_id,monthly_salary").eq("id", employee_id).maybeSingle();
  if (!employee || !/^\d{4}-\d{2}-01$/.test(payroll_month) || !Number.isInteger(working_days) || working_days < 1 || !Number.isFinite(paid_days) || paid_days < 0 || paid_days > working_days || !Number.isFinite(deductions) || deductions < 0) throw new Error("Invalid payroll inputs.");
  const gross_salary = Number(employee.monthly_salary);
  if (!Number.isFinite(gross_salary) || gross_salary < 0) throw new Error("Employee monthly salary is invalid.");
  const { data: existingPayroll, error: existingError } = await supabase.from("society_employee_payroll").select("id,payment_status").eq("employee_id", employee_id).eq("payroll_month", payroll_month).maybeSingle();
  if (existingError) throw new Error(existingError.message);
  if (existingPayroll && existingPayroll.payment_status !== "draft") throw new Error("Approved or paid payroll cannot be regenerated. Only draft payroll can be revised.");
  const { data, error } = await supabase.from("society_employee_payroll").upsert({ society_id:employee.society_id, employee_id, payroll_month, working_days, paid_days, gross_salary, deductions, payment_status:"draft", approved_by:null, payment_date:null, payment_reference:null, updated_at:new Date().toISOString() }, { onConflict:"employee_id,payroll_month" }).select("id").single();
  if (error) throw new Error(error.message);
  const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id:user.id, action:"create_employee_payroll_draft", entity_type:"society_employee_payroll", entity_id:data.id, details:{ society_id:employee.society_id, employee_id, payroll_month, working_days, paid_days, gross_salary, deductions } });
  if (auditError) throw new Error("Payroll draft saved, but audit logging failed: " + auditError.message);
  revalidatePath("/admin/operations");
}

export async function updateEmployeePayrollStatus(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Platform Super Admin permission required.");
  const id = String(formData.get("payroll_id") ?? "");
  const status = String(formData.get("payment_status") ?? "");
  if (!id || !["approved","paid"].includes(status)) throw new Error("Invalid payroll status.");
  const { data: current } = await supabase.from("society_employee_payroll").select("id,society_id,payment_status").eq("id",id).maybeSingle();
  if (!current) throw new Error("Payroll record not found.");
  if (status === "approved" && current.payment_status !== "draft") throw new Error("Only draft payroll can be approved.");
  if (status === "paid" && current.payment_status !== "approved") throw new Error("Payroll must be approved before marking it paid.");
  const payment_date = String(formData.get("payment_date") ?? new Date().toISOString().slice(0,10));
  if (status === "paid" && !new RegExp("^[0-9]{4}-[0-9]{2}-[0-9]{2}$").test(payment_date)) throw new Error("Enter a valid payment date.");
  const patch: Record<string,unknown> = status === "approved" ? { payment_status:"approved", approved_by:user.id } : { payment_status:"paid", payment_date, payment_reference:String(formData.get("payment_reference") ?? "").trim() || null };
  const { data, error } = await supabase.from("society_employee_payroll").update({ ...patch, updated_at:new Date().toISOString() }).eq("id",id).eq("payment_status",current.payment_status).select("id,society_id").maybeSingle();
  if (error || !data) throw new Error(error?.message ?? "Payroll not found or already paid.");
  const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id:user.id, action:"update_employee_payroll_"+status, entity_type:"society_employee_payroll", entity_id:id, details:{ society_id:data.society_id, payment_status:status } });
  if (auditError) throw new Error("Payroll status updated, but audit logging failed: " + auditError.message);
  revalidatePath("/admin/operations");
}

export async function generateOverdueMaintenanceReminders() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) throw new Error("Platform Super Admin permission required.");
  const { data, error } = await supabase.rpc("generate_overdue_maintenance_reminders");
  if (error) throw new Error(error.message);
  const { error: auditError } = await supabase.from("audit_logs").insert({ actor_user_id:user.id, action:"generate_overdue_maintenance_reminders", entity_type:"maintenance_bills", details:{ notifications_created:Number(data ?? 0) } });
  if (auditError) throw new Error("Reminders generated, but audit logging failed: " + auditError.message);
  revalidatePath("/admin/operations");
  revalidatePath("/portal");
}
