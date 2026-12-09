import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => String(v ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const money = (v: unknown) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(v ?? 0));

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:"Authentication required"},{status:401});
  const { data: payment, error: paymentError } = await supabase.from("maintenance_payments")
    .select("id,bill_id,amount,payment_date,payment_method,transaction_reference,receipt_number")
    .eq("id",id).maybeSingle();
  if (paymentError || !payment) return NextResponse.json({error:"Receipt not found or access denied"},{status:404});
  const { data: bill, error: billError } = await supabase.from("maintenance_bills")
    .select("id,society_id,membership_id,bill_number,billing_month,description,amount")
    .eq("id",payment.bill_id).maybeSingle();
  if (billError || !bill) return NextResponse.json({error:"Bill not found or access denied"},{status:404});
  const { data: membership } = await supabase.from("society_memberships")
    .select("id,user_id").eq("id",bill.membership_id).eq("user_id",user.id).eq("status","active").maybeSingle();
  const { data: adminRole } = await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","platform_super_admin").maybeSingle();
  if (!membership && !adminRole) return NextResponse.json({error:"Receipt access denied"},{status:403});
  const { data: society } = await supabase.from("societies").select("name,city,state").eq("id",bill.society_id).maybeSingle();
  const receiptNo = payment.receipt_number || payment.id.toUpperCase();
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Maintenance Receipt ${esc(receiptNo)}</title><style>body{font-family:Arial,sans-serif;background:#f1f5f9;color:#17345f;padding:24px}.receipt{max-width:720px;margin:20px auto;background:#fff;border:1px solid #dbe3ee;border-radius:14px;padding:32px}.top{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #0f766e;padding-bottom:18px}h1{font-size:24px;margin:0 0 6px}.muted{color:#64748b;font-size:13px}.amount{font-size:30px;font-weight:bold;color:#0f766e}.line{display:flex;justify-content:space-between;padding:13px 0;border-bottom:1px solid #e8edf3;gap:20px}.line span:first-child{color:#64748b}.actions{text-align:center;margin:18px}@media print{body{background:white;padding:0}.receipt{border:0;margin:0;max-width:none}.actions{display:none}}</style></head><body><div class="receipt"><div class="top"><div><h1>${esc(society?.name || "Society 360°")}</h1><div class="muted">${esc([society?.city,society?.state].filter(Boolean).join(", "))}</div><h2>Maintenance Payment Receipt</h2></div><div style="text-align:right"><div class="muted">Receipt No.</div><b>${esc(receiptNo)}</b><p class="muted">Date: ${esc(payment.payment_date)}</p></div></div><p class="amount">${esc(money(payment.amount))}</p><div class="line"><span>Bill Number</span><b>${esc(bill.bill_number)}</b></div><div class="line"><span>Billing Month</span><b>${esc(bill.billing_month)}</b></div><div class="line"><span>Description</span><b>${esc(bill.description || "Maintenance")}</b></div><div class="line"><span>Bill Amount</span><b>${esc(money(bill.amount))}</b></div><div class="line"><span>Payment Method</span><b>${esc(payment.payment_method || "—")}</b></div><div class="line"><span>Transaction Reference</span><b>${esc(payment.transaction_reference || "—")}</b></div><p class="muted" style="margin-top:24px">Computer-generated receipt for the payment recorded in Society 360°. This receipt confirms only the amount shown above.</p></div><div class="actions"><button onclick="window.print()" style="padding:12px 22px;background:#0f766e;color:white;border:0;border-radius:8px;font-weight:bold">Print / Save as PDF</button></div></body></html>`;
  return new NextResponse(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
}
