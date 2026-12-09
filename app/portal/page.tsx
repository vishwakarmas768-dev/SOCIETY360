import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/actions/auth";
import { submitComplaint, uploadMemberDocument, updateMemberProfile, markNotificationRead } from "@/app/actions/portal";

export const dynamic = "force-dynamic";

const money = (value: number | string) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value || 0));
const date = (value?: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const card: React.CSSProperties = { background: "white", border: "1px solid #e2e8f0", borderRadius: 14, padding: 20 };
const heading: React.CSSProperties = { fontSize: 19, fontWeight: 750, marginBottom: 14, color: "#17345f" };
const muted: React.CSSProperties = { color: "#64748b", fontSize: 13 };

export default async function SocietyPortalPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string }> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("user_profiles").select("full_name,email,phone,account_status").eq("user_id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") { await supabase.auth.signOut(); redirect("/login?error=Account%20is%20inactive"); }

  const { data: memberships } = await supabase.from("society_memberships").select("id,society_id,role,status").eq("user_id", user.id).eq("status", "active");
  if (!memberships?.length) { await supabase.auth.signOut(); redirect("/login?error=No%20active%20society%20assignment"); }
  const ids = memberships.map(m => m.society_id);
  const [{ data: societies }, { data: notices }, { data: bills }, { data: payments }, { data: finances }, { data: complaints }, { data: documents }, { data: societyDocuments }, { data: notifications }] = await Promise.all([
    supabase.from("societies").select("id,name,city,state").in("id", ids),
    supabase.from("society_notices").select("id,society_id,title,body,published_at,created_at").in("society_id", ids).order("published_at", { ascending: false }).limit(20),
    supabase.from("maintenance_bills").select("id,society_id,membership_id,bill_number,billing_month,description,amount,due_date,status").in("membership_id", memberships.map(m => m.id)).order("billing_month", { ascending: false }).limit(30),
    supabase.from("maintenance_payments").select("id,bill_id,amount,payment_date,payment_method,transaction_reference,receipt_number").order("payment_date", { ascending: false }).limit(50),
    supabase.from("society_financial_entries").select("id,society_id,entry_type,entry_date,category,description,amount").in("society_id", ids).order("entry_date", { ascending: false }).limit(50),
    supabase.from("society_complaints").select("id,society_id,subject,category,status,admin_response,created_at").eq("raised_by", user.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("member_documents").select("id,society_id,document_name,document_type,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("society_documents").select("id,society_id,document_name,document_type,created_at").in("society_id", ids).eq("visibility", "members").order("created_at", { ascending: false }).limit(50),
    supabase.from("society_notifications").select("id,society_id,title,body,status,created_at,read_at").eq("recipient_user_id", user.id).order("created_at", { ascending: false }).limit(30)
  ]);

  const societyMap = new Map((societies ?? []).map(s => [s.id, s.name]));
  const billMap = new Map((bills ?? []).map(b => [b.id, b.bill_number]));
  const roleFor = (id: string) => memberships.find(m => m.society_id === id)?.role ?? "member";
  const totalDue = (bills ?? []).filter(b => b.status !== "paid").reduce((sum, b) => sum + Number(b.amount), 0);
  const activeSociety = societies?.[0];
  const metadataName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "";
  const displayName = profile.full_name?.trim() || metadataName || "Member";
  return <main style={{ minHeight: "100vh", background: "#f4f7fb", padding: "24px 16px 56px", color: "#17345f" }}>
    <header style={{ maxWidth: 1120, margin: "0 auto 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div><b style={{ fontSize: 24 }}>society<span style={{ color: "#0d9488" }}>360°</span></b><p style={muted}>MEMBER WORKSPACE</p></div>
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}><span style={{ fontSize: 13 }}>{displayName}</span><form action={signOutAction}><button style={{ padding: "9px 14px", border: "1px solid #cbd5e1", borderRadius: 8, background: "white" }}>Sign out</button></form></div>
    </header>
    <div style={{ maxWidth: 1120, margin: "0 auto", display: "grid", gap: 18 }}>
      {params.error && <div style={{ ...card, color: "#b91c1c" }}>{decodeURIComponent(params.error)}</div>}
      {params.success && <div style={{ ...card, color: "#047857" }}>{decodeURIComponent(params.success)}</div>}
      <section style={card}><p style={{ color: "#0d9488", fontSize: 11, letterSpacing: 2, fontWeight: 800 }}>YOUR SOCIETY ACCESS</p><h1 style={{ fontSize: 29, margin: "8px 0" }}>Welcome, {displayName}</h1><p style={muted}>Your access is limited to the society or societies assigned to your account.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 12, marginTop: 18 }}>
          <div style={{ background: "#f8fafc", padding: 15, borderRadius: 10 }}><div style={muted}>Outstanding bills</div><strong style={{ fontSize: 22 }}>{money(totalDue)}</strong></div>
          <div style={{ background: "#f8fafc", padding: 15, borderRadius: 10 }}><div style={muted}>Active societies</div><strong style={{ fontSize: 22 }}>{societies?.length ?? 0}</strong></div>
          <div style={{ background: "#f8fafc", padding: 15, borderRadius: 10 }}><div style={muted}>My open complaints</div><strong style={{ fontSize: 22 }}>{(complaints ?? []).filter(c => c.status === "open" || c.status === "in_progress").length}</strong></div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>{(societies ?? []).map(s => <span key={s.id} style={{ background: "#e8f4f3", color: "#0f766e", padding: "7px 11px", borderRadius: 20, fontSize: 12 }}>{s.name} · {roleFor(s.id).replaceAll("_", " ")}</span>)}</div>
      </section>

      <section style={card}><h2 style={heading}>My Notifications</h2>{!notifications?.length ? <p style={muted}>No notifications yet.</p> : notifications.map(n=><article key={n.id} style={{padding:"12px 0",borderBottom:"1px solid #edf2f7"}}><div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center"}}><strong>{n.title}</strong><span style={{...muted,color:n.status==="unread"?"#0f766e":"#64748b"}}>{String(n.status).replaceAll("_"," ")}</span></div><p style={{fontSize:14,marginTop:6,whiteSpace:"pre-wrap"}}>{n.body}</p><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginTop:6}}><small style={muted}>{societyMap.get(n.society_id) ?? "Society"} · {date(n.created_at)}</small>{n.status==="unread"&&<form action={markNotificationRead}><input type="hidden" name="notification_id" value={n.id}/><button style={{border:0,borderRadius:7,padding:"7px 11px",background:"#e6f4f1",color:"#0f766e",fontWeight:700}}>Mark as read</button></form>}</div></article>)}</section>
      <section style={card}><h2 style={heading}>Maintenance Bills</h2>{!bills?.length ? <p style={muted}>No maintenance bills have been issued yet.</p> : <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}><thead><tr>{["Bill No.","Society","Month","Amount","Due date","Status"].map(x=><th key={x} style={{ textAlign: "left", padding: 10, background: "#f8fafc" }}>{x}</th>)}</tr></thead><tbody>{bills.map(b=><tr key={b.id}>{[b.bill_number,societyMap.get(b.society_id) ?? "Society",date(b.billing_month),money(b.amount),date(b.due_date),b.status.replaceAll("_"," ")].map((x,i)=><td key={i} style={{ padding: 10, borderBottom: "1px solid #edf2f7" }}>{x}</td>)}</tr>)}</tbody></table></div>}</section>

      <section style={card}><h2 style={heading}>Payment History</h2>{!payments?.length ? <p style={muted}>No payment records available yet.</p> : <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}><thead><tr>{["Date","Bill No.","Amount","Method","Reference","Receipt"].map(x=><th key={x} style={{ textAlign: "left", padding: 10, background: "#f8fafc" }}>{x}</th>)}</tr></thead><tbody>{payments.filter(p=>billMap.has(p.bill_id)).map(p=><tr key={p.id}>{[date(p.payment_date),billMap.get(p.bill_id) ?? "—",money(p.amount),p.payment_method ?? "—",p.transaction_reference ?? "—"].map((x,i)=><td key={i} style={{ padding: 10, borderBottom: "1px solid #edf2f7" }}>{x}</td>)}<td style={{padding:10,borderBottom:"1px solid #edf2f7"}}><a href={`/portal/receipts/${p.id}`} target="_blank" rel="noreferrer" style={{color:"#0f766e",fontWeight:700}}>View / Print</a></td></tr>)}</tbody></table></div>}</section>

      <section style={card}><h2 style={heading}>Society Income & Expenses</h2><p style={{ ...muted, marginBottom: 12 }}>Read-only financial transparency. You cannot edit or approve entries from the member portal.</p>{!finances?.length ? <p style={muted}>No financial entries have been published yet.</p> : <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}><thead><tr>{["Date","Society","Type","Category","Description","Amount"].map(x=><th key={x} style={{ textAlign: "left", padding: 10, background: "#f8fafc" }}>{x}</th>)}</tr></thead><tbody>{finances.map(f=><tr key={f.id}>{[date(f.entry_date),societyMap.get(f.society_id) ?? "Society",f.entry_type,f.category,f.description ?? "—",money(f.amount)].map((x,i)=><td key={i} style={{ padding: 10, borderBottom: "1px solid #edf2f7" }}>{x}</td>)}</tr>)}</tbody></table></div>}</section>

      <section style={card}><h2 style={heading}>Notices & Announcements</h2>{!notices?.length ? <p style={muted}>No notices have been published yet.</p> : notices.map(n=><article key={n.id} style={{ padding: "12px 0", borderBottom: "1px solid #edf2f7" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><strong>{n.title}</strong><span style={muted}>{date(n.published_at || n.created_at)}</span></div><p style={{ marginTop: 7, whiteSpace: "pre-wrap", fontSize: 14, color: "#475569" }}>{n.body}</p><small style={muted}>{societyMap.get(n.society_id)}</small></article>)}</section>

      <section style={card}><h2 style={heading}>My Complaints</h2><form action={submitComplaint} style={{ display: "grid", gap: 10, maxWidth: 680, marginBottom: 22 }}>
        <label style={muted}>Society<select name="society_id" required style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}>{(societies ?? []).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label style={muted}>Category<select name="category" style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}>{["General","Maintenance","Security","Housekeeping","Lift","Water","Electricity","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label style={muted}>Subject<input name="subject" required minLength={3} maxLength={120} style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}/></label>
        <label style={muted}>Description<textarea name="description" required minLength={10} rows={4} style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}/></label>
        <button style={{ justifySelf: "start", background: "#17375d", color: "white", border: 0, borderRadius: 8, padding: "11px 18px", fontWeight: 700 }}>Submit complaint</button>
      </form>
      {!complaints?.length ? <p style={muted}>You have not submitted any complaints yet.</p> : complaints.map(c=><article key={c.id} style={{ borderTop: "1px solid #edf2f7", padding: "12px 0" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><strong>{c.subject}</strong><b style={{ color: c.status === "resolved" ? "#047857" : "#b45309", fontSize: 12 }}>{c.status.replaceAll("_"," ")}</b></div><p style={muted}>{c.category} · {date(c.created_at)}</p>{c.admin_response && <p style={{ marginTop: 6, fontSize: 13 }}>Response: {c.admin_response}</p>}</article>)}</section>

      <section style={card}><h2 style={heading}>My Profile & Documents</h2><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}><div><p style={muted}>Full name</p><b>{displayName}</b></div><div><p style={muted}>Email</p><b>{profile.email || user.email}</b></div><div><p style={muted}>Phone</p><b>{profile.phone || "Not provided"}</b></div></div><h3 style={{ margin: "20px 0 8px", fontWeight: 700 }}>Update profile</h3><form action={updateMemberProfile} style={{ display: "grid", gap: 10, maxWidth: 680, marginBottom: 20 }}><label style={muted}>Full name<input name="full_name" required minLength={2} maxLength={100} defaultValue={displayName === "Member" ? "" : displayName} placeholder="Enter your full name" style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}/></label><label style={muted}>Mobile number<input name="phone" type="tel" maxLength={20} defaultValue={profile.phone || ""} placeholder="Enter your mobile number" style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}/></label><button style={{ justifySelf: "start", background: "#17375d", color: "white", border: 0, borderRadius: 8, padding: "11px 18px", fontWeight: 700 }}>Save profile</button></form><h3 style={{ margin: "20px 0 8px", fontWeight: 700 }}>Upload a document</h3>
        <form action={uploadMemberDocument} encType="multipart/form-data" style={{ display: "grid", gap: 10, maxWidth: 680, marginBottom: 18 }}>
          <label style={muted}>Society<select name="society_id" required style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}>{(societies ?? []).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label style={muted}>Document name<input name="document_name" required maxLength={120} placeholder="e.g. Address proof" style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}/></label>
          <label style={muted}>Document type<select name="document_type" style={{ display: "block", width: "100%", padding: 11, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}>{["Address proof","Identity proof","Ownership proof","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
          <label style={muted}>Choose file (PDF, JPG, PNG · max 10MB)<input name="document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required style={{ display: "block", width: "100%", padding: 10, border: "1px solid #cbd5e1", borderRadius: 8, marginTop: 5 }}/></label>
          <button style={{ justifySelf: "start", background: "#17375d", color: "white", border: 0, borderRadius: 8, padding: "11px 18px", fontWeight: 700 }}>Upload document</button>
        </form>
        <h3 style={{ margin: "20px 0 8px", fontWeight: 700 }}>My uploaded documents</h3>{!documents?.length ? <p style={muted}>No documents have been uploaded to your profile yet.</p> : documents.map(d=><p key={d.id} style={{ padding: 8, borderTop: "1px solid #edf2f7", fontSize: 13 }}><a href={`/portal/documents/${d.id}`} style={{ color: "#0f766e", fontWeight: 700 }}>{d.document_name} · Download</a> · {d.document_type || "Document"} · {date(d.created_at)}</p>)}<h3 style={{ margin: "20px 0 8px", fontWeight: 700 }}>Society documents & circulars</h3>{!societyDocuments?.length ? <p style={muted}>No society documents have been published yet.</p> : societyDocuments.map(d=><p key={d.id} style={{ padding: 8, borderTop: "1px solid #edf2f7", fontSize: 13 }}><a href={`/portal/society-documents/${d.id}`} style={{ color: "#0f766e", fontWeight: 700 }}>{d.document_name} · Download</a> · {d.document_type || "Document"} · {date(d.created_at)} · {societyMap.get(d.society_id)}</p>)}</section>
      <p style={{ textAlign: "center", ...muted }}>Society 360° · Your data is protected by society-level and member-level access controls.</p>
    </div>
  </main>;
}
