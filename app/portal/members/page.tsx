import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addResidentAction } from "@/app/actions/residents";

export const dynamic = "force-dynamic";

export default async function MembersPage({ searchParams }: { searchParams: Promise<{success?:string;error?:string}> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: memberships } = await supabase.from("society_memberships")
    .select("society_id,role,status").eq("user_id", user.id).eq("status", "active");
  if (!memberships?.length) redirect("/portal?error=No%20active%20society%20assignment");
  const societyIds = memberships.map(m => m.society_id);
  const { data: societies } = await supabase.from("societies").select("id,name").in("id", societyIds);
  const adminSocietyIds = memberships.filter(m => m.role === "society_admin").map(m => m.society_id);
  if (!adminSocietyIds.length) redirect("/portal?error=Society%20Admin%20role%20required");
  const { data: residents, error } = await supabase.from("society_residents")
    .select("id,full_name,flat_number,phone,email,status,created_at,society_id")
    .in("society_id", adminSocietyIds).order("flat_number");
  const societyName = new Map((societies ?? []).map(s => [s.id,s.name]));
  return <main style={{minHeight:"100vh",background:"#f4f7fb",padding:24,color:"#17345f"}}>
    <div style={{maxWidth:1100,margin:"0 auto"}}>
      <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:22}}>
        <div><b style={{fontSize:22}}>society<span style={{color:"#0d9488"}}>360°</span></b><p style={{fontSize:12,color:"#64748b"}}>SOCIETY ADMIN · MEMBER MANAGEMENT</p></div>
        <Link href="/portal" style={{padding:"9px 14px",border:"1px solid #cbd5e1",borderRadius:8,background:"white",textDecoration:"none",color:"#17345f"}}>Back to Portal</Link>
      </header>
      <section style={{background:"white",padding:24,borderRadius:14,border:"1px solid #e2e8f0",marginBottom:18}}>
        <p style={{fontSize:11,letterSpacing:2,color:"#0d9488",fontWeight:700}}>RESIDENT DIRECTORY</p>
        <h1 style={{fontSize:28,margin:"8px 0"}}>Member Management</h1>
        <p style={{color:"#64748b",fontSize:14}}>Add and maintain resident records for societies assigned to you.</p>
      </section>
      {params.error && <p role="alert" style={{background:"#fff1f0",color:"#b42318",padding:12,borderRadius:8,marginBottom:14}}>{decodeURIComponent(params.error)}</p>}
      {params.success && <p role="status" style={{background:"#ecfdf5",color:"#047857",padding:12,borderRadius:8,marginBottom:14}}>{decodeURIComponent(params.success)}</p>}
      <section style={{background:"white",padding:24,borderRadius:14,border:"1px solid #e2e8f0",marginBottom:18}}>
        <h2 style={{fontSize:18,marginBottom:16}}>Add New Member</h2>
        <form action={addResidentAction} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}}>
          <label style={field}>Full Name *<input name="full_name" required placeholder="Resident full name" style={input}/></label>
          <label style={field}>Flat / House Number *<input name="flat_number" required placeholder="e.g. A-101" style={input}/></label>
          <label style={field}>Mobile Number<input name="phone" type="tel" placeholder="Mobile number" style={input}/></label>
          <label style={field}>Email Address<input name="email" type="email" placeholder="name@example.com" style={input}/></label>
          <label style={field}>Society *<select name="society_id" required defaultValue={adminSocietyIds.length===1?adminSocietyIds[0]:""} style={input}><option value="" disabled>Select society</option>{(societies??[]).filter(s=>adminSocietyIds.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <div style={{display:"flex",alignItems:"end"}}><button type="submit" style={{background:"#17375d",color:"white",border:0,borderRadius:8,padding:"12px 18px",fontWeight:700,width:"100%"}}>Add Member</button></div>
        </form>
      </section>
      <section style={{background:"white",padding:24,borderRadius:14,border:"1px solid #e2e8f0"}}>
        <h2 style={{fontSize:18,marginBottom:14}}>Registered Members ({residents?.length ?? 0})</h2>
        {error ? <p style={{color:"#b42318"}}>Unable to load members: {error.message}</p> : residents?.length ? <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}><thead><tr>{["Member","Flat","Society","Mobile","Email","Status"].map(h=><th key={h} style={th}>{h}</th>)}</tr></thead><tbody>{residents.map(r=><tr key={r.id}>{[r.full_name,r.flat_number,societyName.get(r.society_id)??"—",r.phone??"—",r.email??"—",r.status].map((v,i)=><td key={i} style={td}>{v}</td>)}</tr>)}</tbody></table></div> : <p style={{padding:24,textAlign:"center",color:"#64748b"}}>No members added yet. Use the form above to register the first resident.</p>}
      </section>
      <p style={{fontSize:12,color:"#64748b",marginTop:14}}>Only active Society Admins can add or manage resident records. Committee Members have read-only access; regular Members can only access their own linked record.</p>
    </div>
  </main>;
}

const field: React.CSSProperties = {display:"grid",gap:6,fontSize:12,fontWeight:650,color:"#475569"};
const input: React.CSSProperties = {minHeight:42,border:"1px solid #cbd5e1",borderRadius:8,padding:"9px 11px",font:"inherit",color:"#17345f",background:"white"};
const th: React.CSSProperties = {fontSize:11,color:"#64748b",padding:12,borderBottom:"1px solid #e2e8f0"};
const td: React.CSSProperties = {fontSize:12,color:"#334155",padding:12,borderBottom:"1px solid #f1f5f9"};
