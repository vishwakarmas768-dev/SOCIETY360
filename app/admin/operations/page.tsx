import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminRecord, updateComplaintStatus, uploadSocietyDocument, saveEmployeeAttendance, createEmployeePayroll, updateEmployeePayrollStatus, generateOverdueMaintenanceReminders } from "@/app/actions/admin-operations";
import { createApprovalRequest, decideApproval, createIncomeEntry, createMonthlyMaintenanceBills, recordMaintenancePayment, updateServiceRequestStatus, linkResidentAccount, createSocietySubscription, updateSocietySubscriptionStatus } from "@/app/actions/finance-approvals";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;
const money = (value: unknown) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value ?? 0));
const date = (value: unknown) => value ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(String(value))) : "—";
const styles = {
  page: { minHeight: "100vh", background: "#f4f7fb", color: "#152943", padding: "32px 4vw", fontFamily: "Arial, sans-serif" },
  wrap: { maxWidth: 1440, margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" as const, marginBottom: 26 },
  card: { background: "#fff", border: "1px solid #e4eaf1", borderRadius: 14, padding: 20, boxShadow: "0 3px 14px rgba(20,45,75,.04)" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 14, marginBottom: 22 },
  title: { fontSize: 13, color: "#687b91", marginBottom: 10 },
  value: { fontSize: 27, fontWeight: 750 as const, color: "#173b65" },
  section: { fontSize: 18, margin: "0 0 14px", color: "#173b65" },
  table: { width: "100%", borderCollapse: "collapse" as const, fontSize: 13 },
  th: { textAlign: "left" as const, color: "#718198", fontSize: 11, letterSpacing: ".05em", padding: "11px 10px", borderBottom: "1px solid #e8edf3" },
  td: { padding: "12px 10px", borderBottom: "1px solid #edf1f5", verticalAlign: "top" as const },
  muted: { color: "#75859a", fontSize: 13 },
  pill: { display: "inline-block", background: "#e8f5f3", color: "#087d72", padding: "4px 9px", borderRadius: 20, fontSize: 11, fontWeight: 700 as const }
};
function DataTable({ title, rows, columns, empty }: { title: string; rows: Row[]; columns: { key: string; label: string; render?: (value: unknown, row: Row) => ReactNode }[]; empty: string }) {
  return <section style={{ ...styles.card, marginBottom: 18, overflowX: "auto" }}>
    <h2 style={styles.section}>{title} <span style={styles.muted}>({rows.length})</span></h2>
    <table style={styles.table}><thead><tr>{columns.map(c => <th style={styles.th} key={c.key}>{c.label}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map((row, i) => <tr key={String(row.id ?? i)}>{columns.map(c => <td style={styles.td} key={c.key}>{c.render ? c.render(row[c.key], row) : String(row[c.key] ?? "—")}</td>)}</tr>) : <tr><td style={styles.td} colSpan={columns.length}><span style={styles.muted}>{empty}</span></td></tr>}</tbody>
    </table>
  </section>;
}

export default async function OperationsConsole() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "platform_super_admin").maybeSingle();
  if (!role) redirect("/");

  const [societies, units, residents, vendors, requests, employees, attendance, payroll, approvals, notices, bills, payments, finances, budgets, subscriptions, documents, logs] = await Promise.all([
    supabase.from("societies").select("id,name,status,city,state").order("name"),
    supabase.from("society_units").select("id,society_id,unit_number,building_name,unit_type,occupancy_status,area_sqft").order("unit_number").limit(100),
    supabase.from("society_residents").select("id,society_id,user_id,full_name,flat_number,phone,email,status").order("full_name").limit(100),
    supabase.from("society_vendors").select("id,society_id,vendor_name,service_category,contact_person,phone,status,contract_end").order("vendor_name").limit(100),
    supabase.from("society_service_requests").select("id,society_id,request_number,title,category,priority,status,due_date,assigned_employee_id,vendor_id,created_at").order("created_at",{ascending:false}).limit(100),
    supabase.from("society_employees").select("id,society_id,full_name,employee_code,designation,phone,status,monthly_salary").order("full_name").limit(100),
    supabase.from("society_employee_attendance").select("id,society_id,employee_id,attendance_date,attendance_status,check_in,check_out,remarks").order("attendance_date",{ascending:false}).limit(150),
    supabase.from("society_employee_payroll").select("id,society_id,employee_id,payroll_month,working_days,paid_days,gross_salary,deductions,net_salary,payment_status,payment_date,payment_reference").order("payroll_month",{ascending:false}).limit(100),
    supabase.from("society_approvals").select("id,society_id,request_type,title,amount,status,created_at").order("created_at",{ascending:false}).limit(100),
    supabase.from("society_notices").select("id,society_id,title,published_at,created_at").order("created_at",{ascending:false}).limit(100),
    supabase.from("maintenance_bills").select("id,society_id,membership_id,bill_number,billing_month,amount,status,due_date").order("billing_month",{ascending:false}).limit(100),
    supabase.from("maintenance_payments").select("id,society_id,bill_id,amount,payment_date,payment_method,transaction_reference").order("payment_date",{ascending:false}).limit(100),
    supabase.from("society_financial_entries").select("id,society_id,entry_type,entry_date,category,description,amount,reference_number").order("entry_date",{ascending:false}).limit(100),
    supabase.from("society_budgets").select("id,society_id,financial_year,category,budget_amount").order("financial_year",{ascending:false}).limit(100),
    supabase.from("society_subscriptions").select("id,society_id,plan_name,billing_cycle,base_amount,commission_rate,start_date,end_date,status").order("created_at",{ascending:false}).limit(100),
    supabase.from("society_documents").select("id,society_id,document_name,document_type,visibility,created_at").order("created_at",{ascending:false}).limit(100),
    supabase.from("audit_logs").select("id,action,entity_type,entity_id,created_at").order("created_at",{ascending:false}).limit(50)
  ]);
  const list = (r: {data: Row[] | null; error: {message:string} | null}, name: string) => {
    if (r.error) console.error("Operations query failed:", name, r.error.message);
    return r.data ?? [];
  };
  const s=list(societies,"societies"), u=list(units,"units"), res=list(residents,"residents"), ven=list(vendors,"vendors"), req=list(requests,"requests"), emp=list(employees,"employees"), att=list(attendance,"attendance"), payr=list(payroll,"payroll"), app=list(approvals,"approvals"), not=list(notices,"notices"), bil=list(bills,"bills"), pay=list(payments,"payments"), fin=list(finances,"finances"), bud=list(budgets,"budgets"), sub=list(subscriptions,"subscriptions"), docs=list(documents,"documents"), audit=list(logs,"audit");
  const [{ data: financeMonthRows, error: financeMonthError }, { data: budgetRows, error: budgetRowsError }, { data: reconciliationRows, error: reconciliationError }] = await Promise.all([
    supabase.from("society_finance_monthly_summary").select("society_id,month,income,expense,entry_count").order("month",{ascending:false}),
    supabase.from("society_budget_actual_summary").select("society_id,financial_year,category,budget_amount,actual_expense,balance,utilization").order("financial_year",{ascending:false}),
    supabase.from("society_maintenance_reconciliation").select("id,society_id,bill_number,billing_month,billed_amount,received_amount,outstanding_amount,due_date,reconciliation_status").order("billing_month",{ascending:false})
  ]);
  if (financeMonthError) console.error("Monthly finance summary failed:",financeMonthError.message);
  if (budgetRowsError) console.error("Budget actual summary failed:",budgetRowsError.message);
  if (reconciliationError) console.error("Maintenance reconciliation failed:",reconciliationError.message);
  const societyName = (id: unknown): string => String(s.find(x => x.id === id)?.name ?? "Society");
  const openReq = req.filter(x => !["resolved","closed","completed"].includes(String(x.status).toLowerCase())).length;
  const pendingApprovals = app.filter(x => String(x.status).toLowerCase() === "pending").length;
  const todayDate = new Date();
  const vendorExpiry = ven.filter(x => String(x.status).toLowerCase() === "active" && x.contract_end).map(x => ({...x, daysLeft: Math.ceil((new Date(String(x.contract_end)+"T00:00:00").getTime()-new Date(todayDate.getFullYear(),todayDate.getMonth(),todayDate.getDate()).getTime())/86400000)}));
  const expiredVendorContracts = vendorExpiry.filter(x => x.daysLeft < 0).length;
  const expiringVendorContracts = vendorExpiry.filter(x => x.daysLeft >= 0 && x.daysLeft <= 30).length;
  const totalIncome = (financeMonthRows ?? []).reduce((sum,x)=>sum+Number(x.income??0),0);
  const totalExpense = (financeMonthRows ?? []).reduce((sum,x)=>sum+Number(x.expense??0),0);
  const financeMonths = (financeMonthRows ?? []).map(x=>({id:String(x.society_id)+"-"+String(x.month),month:String(x.month).slice(0,7),income:Number(x.income??0),expense:Number(x.expense??0),net:Number(x.income??0)-Number(x.expense??0),count:Number(x.entry_count??0),society_id:String(x.society_id)}));
  const now = new Date();
  const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear()-1;
  const currentFY = `${fyStartYear}-${String(fyStartYear+1).slice(-2)}`;
  const budgetActual = (budgetRows ?? []).filter(x=>String(x.financial_year)===currentFY).map(x=>({society_id:String(x.society_id),category:String(x.category),budget_amount:Number(x.budget_amount??0),actual:Number(x.actual_expense??0),variance:Number(x.balance??0),utilization:Number(x.utilization??0)}));
  const billReconciliation = (reconciliationRows ?? []).map(b=>({id:String(b.id),bill_number:String(b.bill_number??"—"),society_id:String(b.society_id??""),billing_month:String(b.billing_month??""),amount:Number(b.billed_amount??0),paid:Number(b.received_amount??0),outstanding:Number(b.outstanding_amount??0),due_date:String(b.due_date??""),status:String(b.reconciliation_status??"").replaceAll("_"," ").replace(/^./,x=>x.toUpperCase())}));
  const reconciliationTotals = billReconciliation.reduce((a,b)=>({billed:a.billed+b.amount,paid:a.paid+b.paid,outstanding:a.outstanding+b.outstanding}),{billed:0,paid:0,outstanding:0});
  const errors = [societies,units,residents,vendors,requests,employees,attendance,payroll,approvals,notices,bills,payments,finances,budgets,subscriptions,documents,logs].filter(x=>x.error).length + [financeMonthError,budgetRowsError,reconciliationError].filter(Boolean).length;

  return <main style={styles.page}><div style={styles.wrap}>
    <header style={styles.header}><div><div style={{color:"#0b968a",fontWeight:700,fontSize:12,letterSpacing:".12em"}}>SOCIETY 360° · PLATFORM OPERATIONS</div><h1 style={{fontSize:30,margin:"8px 0"}}>Operations Console</h1><p style={styles.muted}>Live database overview · Read-only monitoring · Super Admin access</p></div><a href="/" style={{color:"#0b8078",fontWeight:700,textDecoration:"none"}}>← Back to Dashboard</a></header>
    <div style={styles.grid}>
      {[["Societies",s.length],["Units",u.length],["Residents",res.length],["Vendors",ven.length],["Open service requests",openReq],["Pending approvals",pendingApprovals],["Employees",emp.length],["Published notices",not.length]].map(([label,value])=><article style={styles.card} key={String(label)}><div style={styles.title}>{label}</div><div style={styles.value}>{value}</div></article>)}
      <article style={styles.card}><div style={styles.title}>Recorded income</div><div style={styles.value}>{money(totalIncome)}</div></article>
      <article style={styles.card}><div style={styles.title}>Recorded expenses</div><div style={styles.value}>{money(totalExpense)}</div></article>
      <article style={styles.card}><div style={styles.title}>Expired vendor contracts</div><div style={{...styles.value,color:expiredVendorContracts?"#b42318":"#173b65"}}>{expiredVendorContracts}</div></article>
      <article style={styles.card}><div style={styles.title}>Contracts expiring in 30 days</div><div style={{...styles.value,color:expiringVendorContracts?"#b7791f":"#173b65"}}>{expiringVendorContracts}</div></article>
    </div>
    {errors>0 && <p style={{...styles.muted,marginBottom:18}}>Some tables could not be loaded ({errors}). Please review server logs before enabling write workflows.</p>}
    <section style={{ ...styles.card, marginBottom: 18 }}>
      <h2 style={styles.section}>Quick Create · Admin Actions</h2>
      <p style={{ ...styles.muted, marginBottom: 16 }}>New records are created under the selected society and recorded in the audit trail.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 14 }}>
        {[
          {kind:"unit",title:"Add Unit / Flat",fields:[["unit_number","Unit / Flat No.","text"],["building_name","Building","text"],["floor_number","Floor","number"],["area_sqft","Area (sq ft)","number"]]},
          {kind:"resident",title:"Add Resident",fields:[["full_name","Resident Full Name","text"],["flat_number","Flat Number","text"],["phone","Phone","tel"],["email","Email","email"]]},
          {kind:"vendor",title:"Add Vendor",fields:[["vendor_name","Vendor Name","text"],["service_category","Service Category","text"],["contact_person","Contact Person","text"],["phone","Phone","tel"],["email","Email","email"]]},
          {kind:"employee",title:"Add Society Employee",fields:[["full_name","Full Name","text"],["employee_code","Employee Code","text"],["designation","Designation","text"],["phone","Phone","tel"],["monthly_salary","Monthly Salary (₹)","number"]]},
          {kind:"notice",title:"Publish Notice",fields:[["title","Notice Title","text"],["body","Notice Message","textarea"]]},
          {kind:"budget",title:"Add Budget",fields:[["category","Budget Category","text"],["financial_year","Financial Year","text"],["budget_amount","Budget Amount (₹)","number"]]}
        ].map(form => <form key={form.kind} action={createAdminRecord} style={{ border:"1px solid #e4eaf1",borderRadius:12,padding:14,display:"grid",gap:9 }}>
          <input type="hidden" name="kind" value={form.kind}/>
          <b style={{fontSize:14,color:"#173b65"}}>{form.title}</b>
          <select name="society_id" required defaultValue="" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8,background:"#fff",fontSize:13}}>
            <option value="" disabled>Select Society *</option>
            {s.map(item=><option key={String(item.id)} value={String(item.id)}>{String(item.name)}</option>)}
          </select>
          {form.fields.map(([name,label,type])=>type==="textarea"
            ? <textarea key={name} name={name} required placeholder={label} rows={3} style={{padding:10,border:"1px solid #dce4ed",borderRadius:8,font: "inherit",fontSize:13}}/>
            : <input key={name} name={name} type={type} required={["unit_number","vendor_name","full_name","title","category","budget_amount"].includes(name)} placeholder={label} style={{padding:10,border:"1px solid #dce4ed",borderRadius:8,fontSize:13}}/>
          )}
          <button type="submit" disabled={s.length===0} style={{padding:"10px 12px",border:0,borderRadius:8,background:"#123b62",color:"#fff",fontWeight:700,cursor:"pointer"}}>Save {form.kind==="notice"?"Notice":form.kind==="budget"?"Budget":"Record"}</button>
        </form>)}
      </div>
    </section>
    <section style={{ ...styles.card, marginBottom: 18 }}>
      <h2 style={styles.section}>Residents & Financial Controls</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
        <form action={linkResidentAccount} style={{border:"1px solid #e4eaf1",borderRadius:12,padding:14,display:"grid",gap:9}}>
          <b style={{fontSize:14,color:"#173b65"}}>Link Resident to Verified Login</b>
          <select name="resident_id" required defaultValue="" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}>
            <option value="" disabled>Select Resident *</option>{res.filter(x=>!x.user_id).map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.full_name)} · Flat {String(x.flat_number)} · {societyName(x.society_id)}</option>)}
          </select>
          <input name="email" type="email" required placeholder="Registered & verified login email" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <button type="submit" disabled={res.filter(x=>!x.user_id).length===0} style={{padding:10,border:0,borderRadius:8,background:"#087d72",color:"#fff",fontWeight:700}}>Link Account</button>
        </form>
        <form action={createIncomeEntry} style={{border:"1px solid #e4eaf1",borderRadius:12,padding:14,display:"grid",gap:9}}>
          <b style={{fontSize:14,color:"#173b65"}}>Record Society Income</b>
          <select name="society_id" required defaultValue="" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}><option value="" disabled>Select Society *</option>{s.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select>
          <input name="category" required placeholder="Income category (e.g. Rent)" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="description" placeholder="Description" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="amount" type="number" min="1" step="0.01" required placeholder="Amount (₹)" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="entry_date" type="date" required style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="reference_number" placeholder="Receipt / reference no." style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <button type="submit" disabled={s.length===0} style={{padding:10,border:0,borderRadius:8,background:"#087d72",color:"#fff",fontWeight:700}}>Record Income</button>
        </form>
        <form action={createApprovalRequest} style={{border:"1px solid #e4eaf1",borderRadius:12,padding:14,display:"grid",gap:9}}>
          <b style={{fontSize:14,color:"#173b65"}}>Submit Expense for Approval</b>
          <select name="society_id" required defaultValue="" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}><option value="" disabled>Select Society *</option>{s.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select>
          <input name="category" required placeholder="Expense category" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="description" required placeholder="Expense description" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="amount" type="number" min="1" step="0.01" required placeholder="Amount (₹)" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <button type="submit" disabled={s.length===0} style={{padding:10,border:0,borderRadius:8,background:"#b7791f",color:"#fff",fontWeight:700}}>Send for Approval</button>
        </form>
      </div>
    </section>
    <section style={{...styles.card,marginBottom:18}}>
      <h2 style={styles.section}>Maintenance Billing & Collections</h2>
      <p style={{...styles.muted,marginBottom:14}}>Generate monthly bills for all active society memberships. Duplicate bills for the same member and month are skipped.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
        <form action={createMonthlyMaintenanceBills} style={{border:"1px solid #e4eaf1",borderRadius:12,padding:14,display:"grid",gap:9}}>
          <b style={{fontSize:14,color:"#173b65"}}>Generate Monthly Bills</b>
          <select name="society_id" required defaultValue="" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}>
            <option value="" disabled>Select Society</option>{s.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}
          </select>
          <input name="billing_month" type="month" required style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="amount" type="number" min="1" step="0.01" required placeholder="Maintenance per member (₹)" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="due_date" type="date" aria-label="Due date" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="description" placeholder="Bill description" defaultValue="Monthly maintenance" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <button type="submit" disabled={s.length===0} style={{padding:10,border:0,borderRadius:8,background:"#173b65",color:"#fff",fontWeight:700}}>Generate Bills</button>
        </form>
        <form action={recordMaintenancePayment} style={{border:"1px solid #e4eaf1",borderRadius:12,padding:14,display:"grid",gap:9}}>
          <b style={{fontSize:14,color:"#173b65"}}>Record Maintenance Payment</b>
          <select name="bill_id" required defaultValue="" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}>
            <option value="" disabled>Select Bill</option>{bil.filter(x=>String(x.status)!=="paid").map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.bill_number)} · {societyName(x.society_id)} · {money(x.amount)}</option>)}
          </select>
          <input name="amount" type="number" min="0.01" step="0.01" required placeholder="Payment amount (₹)" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <input name="payment_date" type="date" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <select name="payment_method" defaultValue="bank_transfer" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}>
            <option value="bank_transfer">Bank Transfer</option><option value="upi">UPI</option><option value="cash">Cash</option><option value="cheque">Cheque</option><option value="online">Online</option>
          </select>
          <input name="transaction_reference" placeholder="Transaction / receipt reference" style={{padding:10,border:"1px solid #dce4ed",borderRadius:8}}/>
          <button type="submit" disabled={bil.filter(x=>String(x.status)!=="paid").length===0} style={{padding:10,border:0,borderRadius:8,background:"#087d72",color:"#fff",fontWeight:700}}>Save Payment</button>
        </form>
      </div>
    </section>
    <DataTable title="Pending & Recent Approvals" rows={app} columns={[{key:"title",label:"REQUEST"},{key:"amount",label:"AMOUNT",render:money},{key:"status",label:"STATUS"},{key:"created_at",label:"RAISED",render:date},{key:"id",label:"DECISION",render:(v,row)=>String(row.status)==="pending" ? <form action={decideApproval} style={{display:"flex",gap:6,flexWrap:"wrap"}}><input type="hidden" name="approval_id" value={String(v)}/><input name="decision_note" placeholder="Decision note" style={{width:120,padding:6,border:"1px solid #dce4ed",borderRadius:6}}/><button name="decision" value="approved" style={{padding:"6px 9px",background:"#087d72",color:"#fff",border:0,borderRadius:6}}>Approve</button><button name="decision" value="rejected" style={{padding:"6px 9px",background:"#a33",color:"#fff",border:0,borderRadius:6}}>Reject</button></form> : "—"}]} empty="No approval requests yet."/>
    <DataTable title="Society Directory" rows={s} columns={[{key:"name",label:"SOCIETY"},{key:"city",label:"CITY"},{key:"state",label:"STATE"},{key:"status",label:"STATUS",render:v=>String(v??"—").toUpperCase()}]} empty="No societies registered yet."/>
    <DataTable title="Units & Flats" rows={u} columns={[{key:"unit_number",label:"UNIT"},{key:"building_name",label:"BUILDING"},{key:"unit_type",label:"TYPE"},{key:"occupancy_status",label:"OCCUPANCY"},{key:"area_sqft",label:"AREA (SQ FT)"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No unit records yet."/>
    <DataTable title="Residents" rows={res} columns={[{key:"full_name",label:"RESIDENT"},{key:"flat_number",label:"FLAT"},{key:"phone",label:"PHONE"},{key:"email",label:"EMAIL"},{key:"status",label:"STATUS"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No residents registered yet."/>
    <section style={{...styles.card,marginBottom:18,overflowX:"auto"}}>
      <h2 style={styles.section}>Budget vs Actual · Financial Year {currentFY}</h2>
      <p style={styles.muted}>Actual expenses are matched by society and category against the approved annual budget. Based on the latest 100 finance entries currently loaded.</p>
      <table style={styles.table}><thead><tr>{["SOCIETY","CATEGORY","APPROVED BUDGET","ACTUAL EXPENSE","BALANCE","UTILIZATION"].map(x=><th style={styles.th} key={x}>{x}</th>)}</tr></thead><tbody>
      {budgetActual.map(x=><tr key={String(x.society_id)+"-"+String(x.category)}><td style={styles.td}>{societyName(x.society_id)}</td><td style={styles.td}>{String(x.category)}</td><td style={styles.td}>{money(x.budget_amount)}</td><td style={styles.td}>{money(x.actual)}</td><td style={styles.td}>{money(x.variance)}</td><td style={styles.td}>{x.utilization.toFixed(1)}%</td></tr>)}
      {budgetActual.length===0&&<tr><td style={styles.td} colSpan={6}>No budgets found for this financial year.</td></tr>}</tbody></table>
    </section>
    <DataTable title="Vendors" rows={ven} columns={[{key:"vendor_name",label:"VENDOR"},{key:"service_category",label:"SERVICE"},{key:"contact_person",label:"CONTACT"},{key:"phone",label:"PHONE"},{key:"contract_end",label:"CONTRACT EXPIRY",render:v=>{if(!v)return "Not set";const days=Math.ceil((new Date(String(v)).getTime()-Date.now())/86400000);return days<0?"Expired · "+date(v):days<=30?"Due in "+days+" days · "+date(v):date(v)}},{key:"status",label:"STATUS"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No vendors registered yet."/>
    <section style={{ ...styles.card, marginBottom: 18, overflowX:"auto" }}>
      <h2 style={styles.section}>Complaint Resolution Desk</h2>
      <table style={styles.table}><thead><tr>{["COMPLAINT","SOCIETY","STATUS","ADMIN RESPONSE","UPDATE"].map(x=><th style={styles.th} key={x}>{x}</th>)}</tr></thead>
      <tbody>{(await supabase.from("society_complaints").select("id,society_id,subject,status,admin_response,created_at").order("created_at",{ascending:false}).limit(100)).data?.map(item=><tr key={String(item.id)}>
        <td style={styles.td}>{String(item.subject)}</td><td style={styles.td}>{String(societyName(item.society_id))}</td><td style={styles.td}>{String(item.status)}</td>
        <td style={styles.td}>{String(item.admin_response ?? "—")}</td>
        <td style={styles.td}><form action={updateComplaintStatus} style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          <input type="hidden" name="complaint_id" value={String(item.id)}/>
          <select name="status" defaultValue={String(item.status)} style={{padding:7,border:"1px solid #dce4ed",borderRadius:7}}>
            <option value="open">Open</option><option value="in_progress">In Progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
          </select>
          <input name="admin_response" defaultValue={String(item.admin_response ?? "")} placeholder="Response" style={{padding:7,border:"1px solid #dce4ed",borderRadius:7,minWidth:120}}/>
          <button style={{padding:"7px 10px",border:0,borderRadius:7,background:"#123b62",color:"#fff",fontWeight:700}}>Update</button>
        </form></td></tr>) ?? <tr><td style={styles.td} colSpan={5}>No complaints yet.</td></tr>}</tbody></table>
    </section>
    <DataTable title="Service Requests & Complaints" rows={req} columns={[{key:"request_number",label:"REQUEST #"},{key:"title",label:"SUBJECT"},{key:"category",label:"CATEGORY"},{key:"priority",label:"PRIORITY"},{key:"status",label:"STATUS"},{key:"due_date",label:"DUE DATE",render:date},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))},{key:"id",label:"ASSIGN & UPDATE",render:(v,row)=><form action={updateServiceRequestStatus} style={{display:"grid",gap:5,minWidth:190}}><input type="hidden" name="request_id" value={String(v)}/><select name="assigned_employee_id" defaultValue={String(row.assigned_employee_id??"")} style={{padding:6,border:"1px solid #dce4ed",borderRadius:6}}><option value="">Unassigned employee</option>{emp.filter(x=>x.society_id===row.society_id && x.status==="active").map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.full_name)}</option>)}</select><select name="vendor_id" defaultValue={String(row.vendor_id??"")} style={{padding:6,border:"1px solid #dce4ed",borderRadius:6}}><option value="">No vendor</option>{ven.filter(x=>x.society_id===row.society_id && x.status==="active").map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.vendor_name)}</option>)}</select><select name="status" defaultValue={String(row.status)} style={{padding:6,border:"1px solid #dce4ed",borderRadius:6}}><option value="open">Open</option><option value="in_progress">In Progress</option><option value="on_hold">On Hold</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button type="submit" style={{padding:"6px 9px",background:"#173b65",color:"#fff",border:0,borderRadius:6}}>Save Assignment</button></form>}]} empty="No service requests yet."/>
    <DataTable title="Society Employees" rows={emp} columns={[{key:"full_name",label:"EMPLOYEE"},{key:"employee_code",label:"EMPLOYEE CODE"},{key:"designation",label:"DESIGNATION"},{key:"phone",label:"PHONE"},{key:"monthly_salary",label:"MONTHLY SALARY",render:money},{key:"status",label:"STATUS"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No employee records yet."/>
    <section style={{...styles.card,marginBottom:18}}>
      <h2 style={styles.section}>Employee Attendance</h2>
      <form action={saveEmployeeAttendance} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10,alignItems:"end"}}>
        <label style={styles.muted}>Employee<select name="employee_id" required style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}><option value="">Select employee</option>{emp.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.full_name)} · {String(societyName(x.society_id))}</option>)}</select></label>
        <label style={styles.muted}>Date<input type="date" name="attendance_date" required defaultValue={new Date().toISOString().slice(0,10)} style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Status<select name="attendance_status" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}>{["present","absent","half_day","leave","holiday"].map(x=><option key={x} value={x}>{x.replace("_"," ")}</option>)}</select></label>
        <label style={styles.muted}>Check-in<input type="time" name="check_in" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Check-out<input type="time" name="check_out" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Remarks<input name="remarks" maxLength={250} style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <button style={{padding:10,background:"#173b65",color:"#fff",border:0,borderRadius:7,fontWeight:700}}>Save Attendance</button>
      </form>
    </section>
    <DataTable title="Attendance Register" rows={att} columns={[{key:"attendance_date",label:"DATE",render:date},{key:"employee_id",label:"EMPLOYEE",render:v=>String(emp.find(x=>x.id===v)?.full_name??"Employee")},{key:"attendance_status",label:"STATUS"},{key:"check_in",label:"CHECK-IN"},{key:"check_out",label:"CHECK-OUT"},{key:"remarks",label:"REMARKS"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No attendance marked yet."/>
    <section style={{...styles.card,marginBottom:18}}>
      <h2 style={styles.section}>Monthly Payroll Preparation</h2>
      <p style={styles.muted}>Net salary = monthly salary × paid days ÷ working days − deductions. Draft payroll can be approved and then marked paid.</p>
      <form action={createEmployeePayroll} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10,alignItems:"end"}}>
        <label style={styles.muted}>Employee<select name="employee_id" required style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}><option value="">Select employee</option>{emp.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.full_name)} · {money(x.monthly_salary)}</option>)}</select></label>
        <label style={styles.muted}>Payroll month<input type="month" name="payroll_month" required style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Working days<input type="number" name="working_days" min="1" max="31" required style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Paid days<input type="number" name="paid_days" min="0" step="0.5" required style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Deductions (₹)<input type="number" name="deductions" min="0" step="0.01" defaultValue="0" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <button style={{padding:10,background:"#173b65",color:"#fff",border:0,borderRadius:7,fontWeight:700}}>Save Payroll Draft</button>
      </form>
    </section>
    <DataTable title="Payroll Register" rows={payr} columns={[{key:"payroll_month",label:"MONTH",render:v=>date(v)},{key:"employee_id",label:"EMPLOYEE",render:v=>String(emp.find(x=>x.id===v)?.full_name??"Employee")},{key:"working_days",label:"WORKING DAYS"},{key:"paid_days",label:"PAID DAYS"},{key:"gross_salary",label:"GROSS",render:money},{key:"deductions",label:"DEDUCTIONS",render:money},{key:"net_salary",label:"NET PAYABLE",render:money},{key:"payment_status",label:"STATUS"},{key:"id",label:"ACTION",render:(v,row)=><form action={updateEmployeePayrollStatus} style={{display:"grid",gap:5}}><input type="hidden" name="payroll_id" value={String(v)}/><select name="payment_status" defaultValue={String(row.payment_status)==="draft"?"approved":"paid"} style={{padding:6,border:"1px solid #dce4ed",borderRadius:6}}><option value="approved">Approve</option><option value="paid">Mark Paid</option></select><input type="date" name="payment_date" defaultValue={new Date().toISOString().slice(0,10)} style={{padding:6,border:"1px solid #dce4ed",borderRadius:6}}/><input name="payment_reference" placeholder="Payment reference" style={{padding:6,border:"1px solid #dce4ed",borderRadius:6}}/><button style={{padding:7,background:"#087d72",color:"#fff",border:0,borderRadius:6}}>Update</button></form>}]} empty="No payroll prepared yet."/>
    <section style={{ ...styles.card, marginBottom: 18, overflowX:"auto" }}>
      <h2 style={styles.section}>Approval Queue <span style={styles.muted}>({pendingApprovals} pending)</span></h2>
      <table style={styles.table}><thead><tr>{["REQUEST","TYPE","AMOUNT","STATUS","DECISION"].map(x=><th style={styles.th} key={x}>{x}</th>)}</tr></thead>
        <tbody>{app.length ? app.map(item=><tr key={String(item.id)}>
          <td style={styles.td}>{String(item.title)}</td><td style={styles.td}>{String(item.request_type)}</td><td style={styles.td}>{money(item.amount)}</td><td style={styles.td}><span style={styles.pill}>{String(item.status).toUpperCase()}</span></td>
          <td style={styles.td}>{item.status==="pending" ? <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <form action={decideApproval}><input type="hidden" name="approval_id" value={String(item.id)}/><input type="hidden" name="decision" value="approved"/><button style={{padding:"7px 10px",border:0,borderRadius:7,background:"#087d72",color:"#fff",fontWeight:700}}>Approve</button></form>
            <form action={decideApproval}><input type="hidden" name="approval_id" value={String(item.id)}/><input type="hidden" name="decision" value="rejected"/><button style={{padding:"7px 10px",border:0,borderRadius:7,background:"#a43d45",color:"#fff",fontWeight:700}}>Reject</button></form>
          </div> : <span style={styles.muted}>Decision recorded</span>}</td>
        </tr>) : <tr><td style={styles.td} colSpan={5}><span style={styles.muted}>No approvals awaiting action.</span></td></tr>}</tbody>
      </table>
    </section>
    <DataTable title="Approvals" rows={app} columns={[{key:"title",label:"REQUEST"},{key:"request_type",label:"TYPE"},{key:"amount",label:"AMOUNT",render:money},{key:"status",label:"STATUS"},{key:"created_at",label:"RAISED ON",render:date},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No approvals raised yet."/>
    <section style={{...styles.card,marginBottom:18,overflowX:"auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><h2 style={styles.section}>Maintenance Payment Reconciliation</h2><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><a href="/admin/operations/export" style={{display:"inline-block",borderRadius:8,padding:"10px 14px",background:"#e8eef7",color:"#173b65",fontWeight:700,textDecoration:"none"}}>Export Financial CSV</a><a href="/admin/operations/export/pdf" target="_blank" rel="noreferrer" style={{display:"inline-block",borderRadius:8,padding:"10px 14px",background:"#e8eef7",color:"#173b65",fontWeight:700,textDecoration:"none"}}>Print / Save PDF</a><form action={generateOverdueMaintenanceReminders}><button type="submit" style={{border:0,borderRadius:8,padding:"10px 14px",background:"#0f766e",color:"#fff",fontWeight:700,cursor:"pointer"}}>Generate Overdue Reminders</button></form></div></div><p style={styles.muted}>Admin-triggered in-app reminders for overdue bills with outstanding balances. Duplicate reminders are prevented. Run this after payment updates; automatic scheduled delivery is not enabled yet.</p>
      <p style={styles.muted}>Bill-wise collection status based on recorded payments. This report uses database-side aggregation across all recorded bills and payments.</p>
      <div style={styles.grid}>
        {[[ "Total billed",reconciliationTotals.billed ],[ "Received",reconciliationTotals.paid ],[ "Outstanding",reconciliationTotals.outstanding ]].map(([label,value])=><article style={styles.card} key={String(label)}><div style={styles.title}>{label}</div><div style={styles.value}>{money(value)}</div></article>)}
      </div>
      <table style={styles.table}><thead><tr>{["BILL #","SOCIETY","BILL MONTH","BILLED","RECEIVED","OUTSTANDING","DUE DATE","RECONCILIATION"].map(x=><th style={styles.th} key={x}>{x}</th>)}</tr></thead><tbody>
        {billReconciliation.map(b=><tr key={b.id}><td style={styles.td}>{b.bill_number}</td><td style={styles.td}>{societyName(b.society_id)}</td><td style={styles.td}>{date(b.billing_month)}</td><td style={styles.td}>{money(b.amount)}</td><td style={styles.td}>{money(b.paid)}</td><td style={styles.td}>{money(b.outstanding)}</td><td style={styles.td}>{date(b.due_date)}</td><td style={styles.td}>{b.status}</td></tr>)}
        {billReconciliation.length===0&&<tr><td style={styles.td} colSpan={8}>No bills available for reconciliation.</td></tr>}
      </tbody></table>
    </section>
    <DataTable title="Maintenance Bills" rows={bil} columns={[{key:"bill_number",label:"BILL #"},{key:"billing_month",label:"BILL MONTH",render:date},{key:"amount",label:"AMOUNT",render:money},{key:"status",label:"STATUS"},{key:"due_date",label:"DUE DATE",render:date},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No maintenance bills yet."/>
    <DataTable title="Maintenance Payments" rows={pay} columns={[{key:"payment_date",label:"PAYMENT DATE",render:date},{key:"amount",label:"AMOUNT",render:money},{key:"payment_method",label:"METHOD"},{key:"transaction_reference",label:"REFERENCE"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No payment records yet. Payment gateway is not connected."/>
    <DataTable title="Month-wise Financial Summary" rows={financeMonths} columns={[{key:"month",label:"MONTH"},{key:"income",label:"INCOME",render:money},{key:"expense",label:"EXPENSE",render:money},{key:"net",label:"NET BALANCE",render:money},{key:"count",label:"ENTRIES"}]} empty="No financial entries available for monthly summary."/>
    <DataTable title="Income & Expenses" rows={fin} columns={[{key:"entry_date",label:"DATE",render:date},{key:"entry_type",label:"TYPE",render:v=>String(v??"").toUpperCase()},{key:"category",label:"CATEGORY"},{key:"description",label:"DESCRIPTION"},{key:"amount",label:"AMOUNT",render:money},{key:"reference_number",label:"REFERENCE"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No financial entries yet."/>
    <DataTable title="Budgets" rows={bud} columns={[{key:"financial_year",label:"FINANCIAL YEAR"},{key:"category",label:"CATEGORY"},{key:"budget_amount",label:"BUDGET",render:money},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No budgets configured yet."/>
    <section style={{...styles.card,marginBottom:18}}>
      <h2 style={styles.section}>Create Society Subscription & Commission Agreement</h2>
      <p style={{...styles.muted,marginBottom:14}}>Record the agreed plan, billing period and commission. The commission base must be explicitly defined in the signed agreement; this form records the agreed rate and base amount only.</p>
      <form action={createSocietySubscription} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10,alignItems:"end"}}>
        <label style={styles.muted}>Society<select name="society_id" required defaultValue="" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}><option value="">Select society</option>{s.map(x=><option key={String(x.id)} value={String(x.id)}>{String(x.name)}</option>)}</select></label>
        <label style={styles.muted}>Plan name<input name="plan_name" required maxLength={80} placeholder="Complete Society Management" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Billing cycle<select name="billing_cycle" defaultValue="annual" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="annual">Annual</option></select></label>
        <label style={styles.muted}>Agreed base amount (₹)<input name="base_amount" type="number" min="0" step="0.01" required defaultValue="0" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Commission rate (%)<input name="commission_rate" type="number" min="0" max="100" step="0.01" required defaultValue="15" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Start date<input name="start_date" type="date" required style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>End date (optional)<input name="end_date" type="date" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <label style={styles.muted}>Status<select name="status" defaultValue="active" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}><option value="trial">Trial</option><option value="active">Active</option><option value="past_due">Past due</option><option value="cancelled">Cancelled</option></select></label>
        <label style={{...styles.muted,gridColumn:"1 / -1"}}>Agreement notes<input name="notes" maxLength={1000} placeholder="Define commission calculation base / approved agreement reference" style={{display:"block",width:"100%",padding:9,border:"1px solid #dce4ed",borderRadius:7}}/></label>
        <button type="submit" disabled={s.length===0} style={{padding:10,background:"#173b65",color:"#fff",border:0,borderRadius:7,fontWeight:700}}>Save Subscription</button>
      </form>
    </section>
    <section style={{...styles.card,marginBottom:18,overflowX:"auto"}}>
      <h2 style={styles.section}>Subscription Lifecycle Management</h2>
      <p style={styles.muted}>Change status only after the agreement or payment position is reviewed. Every status change is recorded in the audit trail.</p>
      <table style={styles.table}><thead><tr>{["SOCIETY","PLAN","CURRENT STATUS","UPDATE STATUS"].map(x=><th style={styles.th} key={x}>{x}</th>)}</tr></thead>
        <tbody>{sub.length ? sub.map(item=><tr key={String(item.id)}>
          <td style={styles.td}>{societyName(item.society_id)}</td><td style={styles.td}>{String(item.plan_name)}</td><td style={styles.td}>{String(item.status).toUpperCase()}</td>
          <td style={styles.td}><form action={updateSocietySubscriptionStatus} style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <input type="hidden" name="subscription_id" value={String(item.id)}/>
            <select name="status" defaultValue={String(item.status)} style={{padding:8,border:"1px solid #dce4ed",borderRadius:7}}>
              <option value="trial">Trial</option><option value="active">Active</option><option value="past_due">Past due</option><option value="cancelled">Cancelled</option>
            </select>
            <button type="submit" style={{padding:"8px 11px",background:"#173b65",color:"#fff",border:0,borderRadius:7,fontWeight:700}}>Update</button>
          </form></td>
        </tr>) : <tr><td style={styles.td} colSpan={4}>No subscriptions to update.</td></tr>}</tbody>
      </table>
    </section>
    <DataTable title="Subscriptions & Commission" rows={sub} columns={[{key:"plan_name",label:"PLAN"},{key:"billing_cycle",label:"BILLING CYCLE"},{key:"base_amount",label:"BASE AMOUNT",render:money},{key:"commission_rate",label:"COMMISSION",render:v=>String(v??0)+"%"},{key:"start_date",label:"START",render:date},{key:"end_date",label:"END",render:date},{key:"status",label:"STATUS"},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No subscription agreements yet."/>
    <DataTable title="Notices" rows={not} columns={[{key:"title",label:"NOTICE"},{key:"published_at",label:"PUBLISHED",render:date},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))}]} empty="No notices published yet."/>
    <section style={{...styles.card,marginBottom:18}}>
      <h2 style={styles.section}>Upload Society Document</h2>
      <form action={uploadSocietyDocument} encType="multipart/form-data" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10,alignItems:"end"}}>
        <label style={styles.muted}>Society<select name="society_id" required style={{display:"block",width:"100%",padding:10,border:"1px solid #dce4ed",borderRadius:8}}><option value="">Select society</option>{s.map(s=><option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}</select></label>
        <label style={styles.muted}>Document name<input name="document_name" required placeholder="AGM Minutes / Rules / Circular" style={{display:"block",width:"100%",padding:10,border:"1px solid #dce4ed",borderRadius:8}}/></label>
        <label style={styles.muted}>Visibility<select name="visibility" style={{display:"block",width:"100%",padding:10,border:"1px solid #dce4ed",borderRadius:8}}><option value="members">Visible to society members</option><option value="private">Admin only</option></select></label>
        <label style={styles.muted}>File (PDF/JPG/PNG, max 10 MB)<input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required style={{display:"block",width:"100%",padding:8}}/></label>
        <button type="submit" style={{padding:11,background:"#173b65",color:"#fff",border:0,borderRadius:8,fontWeight:700}}>Upload Document</button>
      </form>
    </section>
    <DataTable title="Society Documents" rows={docs} columns={[{key:"document_name",label:"DOCUMENT"},{key:"document_type",label:"TYPE"},{key:"visibility",label:"VISIBILITY"},{key:"created_at",label:"UPLOADED",render:date},{key:"society_id",label:"SOCIETY",render:v=>String(societyName(v))},{key:"id",label:"DOWNLOAD",render:v=><a href={"/admin/documents/"+String(v)} style={{color:"#087d72",fontWeight:700}}>Download</a>}]} empty="No society documents uploaded yet."/>
    <DataTable title="Audit Trail" rows={audit} columns={[{key:"created_at",label:"DATE",render:date},{key:"action",label:"ACTION"},{key:"entity_type",label:"ENTITY"},{key:"entity_id",label:"ENTITY ID"}]} empty="No audit events recorded yet."/>
    <footer style={{...styles.muted,textAlign:"center",padding:"18px 0"}}>Society 360° · All records are read-only in this console until role-specific write approvals are enabled.</footer>
  </div></main>;
}
