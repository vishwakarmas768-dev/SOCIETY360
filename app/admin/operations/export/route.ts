import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return '"' + text.replaceAll('"', '""') + '"';
}

async function allRows<T>(query: any): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) return NextResponse.json({ error: "Platform Super Admin permission required" }, { status: 403 });

  try {
    const [monthly, budgets, bills] = await Promise.all([
      allRows<any>(supabase.from("society_finance_monthly_summary").select("society_id,month,income,expense,entry_count").order("month", { ascending: true })),
      allRows<any>(supabase.from("society_budget_actual_summary").select("society_id,financial_year,category,budget_amount,actual_expense,balance,utilization").order("financial_year", { ascending: true })),
      allRows<any>(supabase.from("society_maintenance_reconciliation").select("society_id,bill_number,billing_month,billed_amount,received_amount,outstanding_amount,due_date,reconciliation_status").order("billing_month", { ascending: true }))
    ]);
    const rows = [
      ["REPORT","SOCIETY_ID","PERIOD","CATEGORY","INCOME","EXPENSE","NET","BUDGET","ACTUAL_EXPENSE","BALANCE","UTILIZATION_PERCENT","BILL_NO","BILLED","RECEIVED","OUTSTANDING","DUE_DATE","STATUS"],
      ...monthly.map(x => ["Monthly Finance",x.society_id,x.month,"",x.income,x.expense,Number(x.income)-Number(x.expense),"","","","","","","","","",""]),
      ...budgets.map(x => ["Budget vs Actual",x.society_id,x.financial_year,x.category,"","","",x.budget_amount,x.actual_expense,x.balance,x.utilization,"","","","","",""]),
      ...bills.map(x => ["Maintenance Reconciliation",x.society_id,x.billing_month,"","","","","","","","",x.bill_number,x.billed_amount,x.received_amount,x.outstanding_amount,x.due_date,x.reconciliation_status])
    ];
    const csv = "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="society360-financial-report.csv"', "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Export failed" }, { status: 500 });
  }
}
