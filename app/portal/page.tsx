import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/actions/auth";

export const dynamic = "force-dynamic";
export default async function SocietyPortalPage() {
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user) redirect("/login");
  const {data:profile}=await supabase.from("user_profiles").select("full_name,email,account_status").eq("user_id",user.id).maybeSingle();
  if(!profile||profile.account_status!=="active") { await supabase.auth.signOut(); redirect("/login?error=Account%20is%20inactive"); }
  const {data:memberships}=await supabase.from("society_memberships").select("society_id,role,status").eq("user_id",user.id).eq("status","active");
  if(!memberships?.length) { await supabase.auth.signOut(); redirect("/login?error=No%20active%20society%20assignment"); }
  const ids=memberships.map(m=>m.society_id);
  const {data:societies}=await supabase.from("societies").select("id,name,city,state").in("id",ids);
  const canManageMembers=memberships.some(m=>m.role==="society_admin");
  return <main style={{minHeight:"100vh",background:"#f4f7fb",padding:28,color:"#17345f"}}>
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",maxWidth:1000,margin:"0 auto 28px"}}>
      <div><b style={{fontSize:22}}>society<span style={{color:"#0d9488"}}>360°</span></b><p style={{fontSize:12,color:"#64748b"}}>MEMBER WORKSPACE</p></div>
      <form action={signOutAction}><button style={{padding:"9px 14px",border:"1px solid #cbd5e1",borderRadius:8,background:"white"}}>Sign out</button></form>
    </header>
    <section style={{maxWidth:1000,margin:"0 auto",background:"white",padding:28,borderRadius:16,boxShadow:"0 10px 30px #0f172a0a"}}>
      <p style={{fontSize:12,letterSpacing:2,color:"#0d9488",fontWeight:700}}>YOUR SOCIETY ACCESS</p><h1 style={{fontSize:30,margin:"8px 0"}}>Welcome, {profile.full_name||user.email}</h1>
      <p style={{color:"#64748b"}}>Your access is limited to the society or societies assigned to your account.</p>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:14,marginTop:24}}>
        {(societies??[]).map(s=>{const m=memberships.find(x=>x.society_id===s.id);return <article key={s.id} style={{border:"1px solid #e2e8f0",borderRadius:12,padding:18}}><h2 style={{fontSize:19}}>{s.name}</h2><p style={{color:"#64748b",marginTop:5}}>{[s.city,s.state].filter(Boolean).join(", ")||"Location not provided"}</p><p style={{marginTop:14,fontSize:13}}>Role: <b>{m?.role.replaceAll("_"," ")}</b></p><p style={{fontSize:12,color:"#0d9488",marginTop:4}}>Access: Active</p>{m?.role==="society_admin"&&<Link href="/portal/members" style={{display:"inline-block",marginTop:16,background:"#17375d",color:"white",padding:"10px 14px",borderRadius:8,textDecoration:"none",fontSize:12,fontWeight:700}}>Manage Members →</Link>}</article>})}
      </div>
      <p style={{marginTop:24,fontSize:13,color:"#64748b"}}>Society notices, bills, complaints and member services will appear here as those modules are enabled.</p>
    </section>
  </main>;
}
