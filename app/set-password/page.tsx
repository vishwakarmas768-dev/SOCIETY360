import { setPasswordAction } from "@/app/actions/password";
export default async function SetPasswordPage({ searchParams }: { searchParams: Promise<{error?:string}> }) {
  const { error } = await searchParams;
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"#f4f7fb",padding:20}}>
    <form action={setPasswordAction} style={{width:"min(440px,100%)",background:"white",padding:32,borderRadius:18,boxShadow:"0 16px 50px #0f172a12"}}>
      <div style={{fontSize:12,letterSpacing:2,color:"#0d9488",fontWeight:700}}>SOCIETY 360°</div>
      <h1 style={{fontSize:26,color:"#17345f",marginTop:12}}>Create your password</h1>
      <p style={{color:"#64748b",margin:"8px 0 22px"}}>Set a secure password to access your society workspace.</p>
      {error&&<p role="alert" style={{color:"#b91c1c",marginBottom:12}}>{decodeURIComponent(error)}</p>}
      <label style={{display:"grid",gap:7,marginBottom:14}}>New password<input name="password" type="password" minLength={10} required autoComplete="new-password" style={{padding:12,border:"1px solid #cbd5e1",borderRadius:8}}/></label>
      <label style={{display:"grid",gap:7,marginBottom:18}}>Confirm password<input name="confirm_password" type="password" minLength={10} required autoComplete="new-password" style={{padding:12,border:"1px solid #cbd5e1",borderRadius:8}}/></label>
      <button type="submit" style={{width:"100%",padding:12,background:"#17345f",color:"white",border:0,borderRadius:8,fontWeight:700}}>Save Password</button>
    </form>
  </main>;
}
