import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const esc=(v:unknown)=>String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const money=(v:unknown)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(v??0));
async function allRows(query:any){const out:any[]=[];for(let i=0;;i+=500){const {data,error}=await query.range(i,i+499);if(error)throw new Error(error.message);out.push(...(data??[]));if(!data||data.length<500)break;}return out;}
export async function GET(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return NextResponse.json({error:"Authentication required"},{status:401});
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","platform_super_admin").maybeSingle();
 if(!role)return NextResponse.json({error:"Platform Super Admin permission required"},{status:403});
 try{
  const [monthly,budgets,bills]=await Promise.all([
   allRows(supabase.from("society_finance_monthly_summary").select("society_id,month,income,expense,entry_count").order("month",{ascending:true})),
   allRows(supabase.from("society_budget_actual_summary").select("society_id,financial_year,category,budget_amount,actual_expense,balance,utilization").order("financial_year",{ascending:true})),
   allRows(supabase.from("society_maintenance_reconciliation").select("society_id,bill_number,billing_month,billed_amount,received_amount,outstanding_amount,due_date,reconciliation_status").order("billing_month",{ascending:true}))
  ]);
  const ids=[...new Set([...monthly,...budgets,...bills].map(x=>x.society_id))];
  const {data:societies}=ids.length?await supabase.from("societies").select("id,name").in("id",ids):{data:[] as any[]};
  const names=new Map((societies??[]).map(s=>[s.id,s.name]));
  const table=(title:string,headers:string[],rows:any[][])=>`<h2>${esc(title)}</h2><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.length?rows.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join(""):`<tr><td colspan="${headers.length}">No records</td></tr>`}</tbody></table>`;
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>Society 360 Financial Reports</title><style>body{font:13px Arial,sans-serif;color:#17345f;padding:24px}h1{margin-bottom:4px}h2{margin-top:30px;color:#0f766e}p{color:#64748b}table{border-collapse:collapse;width:100%;margin-top:10px}th,td{border:1px solid #dbe3ee;padding:8px;text-align:left}th{background:#edf4f8}tr{page-break-inside:avoid}.actions{text-align:right;margin:16px 0}@media print{.actions{display:none}body{padding:0}h2{page-break-after:avoid}}</style></head><body><h1>Society 360° — Financial Reports</h1><p>Generated: ${new Date().toLocaleString("en-IN")} · Confidential management report</p><div class="actions"><button onclick="window.print()" style="padding:11px 18px;background:#0f766e;color:white;border:0;border-radius:7px;font-weight:bold">Print / Save as PDF</button></div>${table("Monthly Income & Expenses",["Society","Month","Income","Expense","Net"],monthly.map(x=>[names.get(x.society_id)||x.society_id,x.month,money(x.income),money(x.expense),money(Number(x.income)-Number(x.expense))]))}${table("Budget vs Actual",["Society","Financial Year","Category","Budget","Actual Expense","Balance","Utilization"],budgets.map(x=>[names.get(x.society_id)||x.society_id,x.financial_year,x.category,money(x.budget_amount),money(x.actual_expense),money(x.balance),String(x.utilization??0)+"%"]))}${table("Maintenance Reconciliation",["Society","Bill No.","Month","Billed","Received","Outstanding","Due Date","Status"],bills.map(x=>[names.get(x.society_id)||x.society_id,x.bill_number,x.billing_month,money(x.billed_amount),money(x.received_amount),money(x.outstanding_amount),x.due_date,x.reconciliation_status]))}</body></html>`;
  return new NextResponse(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Report generation failed"},{status:500});}
}
