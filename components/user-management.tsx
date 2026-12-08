"use client";

import { useActionState, useState } from "react";
import { createSocietyUserAction, updateUserAccessAction, setTemporaryPasswordAction, type UserActionState } from "@/app/actions/users";
import { Plus, Search, Mail, ShieldCheck, Users, UserRound, RefreshCw } from "lucide-react";

type SocietyOption = { id:string; name:string };
export type UserRow = { user_id:string; email:string|null; full_name:string|null; phone:string|null; account_status:"active"|"suspended"; society_id:string; society_name:string; role:"society_admin"|"committee_member"|"member"; membership_status:"invited"|"active"|"suspended"; created_at:string };

function InviteForm({ societies, onCancel }: { societies: SocietyOption[]; onCancel:()=>void }) {
  const [state, action, pending] = useActionState(createSocietyUserAction, {} as UserActionState);
  return <form action={action} className="panel" style={{padding:24,marginBottom:20}}>
    <h2 style={{marginBottom:16}}>Create / Invite User</h2>
    {state.error && <p role="alert" style={{color:"#b91c1c",marginBottom:12}}>{state.error}</p>}
    {state.success && <p role="status" style={{color:"#047857",marginBottom:12}}>{state.success}</p>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:14}}>
      <label className="field">Full Name *<input name="full_name" required placeholder="Enter full name"/></label>
      <label className="field">Email Address *<input name="email" type="email" required placeholder="name@example.com"/></label>
      <label className="field">Mobile Number<input name="phone" type="tel" placeholder="10-digit mobile"/></label>
      <label className="field">Assign Society *<select name="society_id" required defaultValue=""><option value="" disabled>Select society</option>{societies.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label className="field">Role *<select name="role" defaultValue="member"><option value="society_admin">Society Admin</option><option value="committee_member">Committee Member</option><option value="member">Member</option></select></label>
    </div>
    <p style={{fontSize:12,color:"#64748b",marginTop:12}}>An invitation email will be sent. Super Admin can also generate a unique temporary password from the user list if needed.</p>
    <div style={{display:"flex",gap:10,marginTop:18}}><button className="primary-button" type="submit" disabled={pending || societies.length===0}><Mail size={15}/>{pending?"Sending...":"Send Invitation"}</button><button type="button" onClick={onCancel} className="secondary-button">Cancel</button></div>
  </form>;
}

function TemporaryPasswordControl({ user }: { user: UserRow }) {
  const [state, action, pending] = useActionState(setTemporaryPasswordAction, {} as UserActionState);
  return <div style={{display:"grid",gap:5,marginTop:6}}>
    <form action={action}>
      <input type="hidden" name="user_id" value={user.user_id}/>
      <button className="secondary-button" type="submit" disabled={pending} style={{fontSize:11,padding:"6px 9px"}}>
        {pending ? "Generating..." : "Set Temporary Password"}
      </button>
    </form>
    {state.error && <small role="alert" style={{color:"#b91c1c"}}>{state.error}</small>}
    {state.temporaryPassword && <div style={{padding:8,background:"#ecfdf5",borderRadius:7,fontSize:11}}>
      <b>Temporary password (copy now):</b><br/>
      <code style={{userSelect:"all",fontSize:12}}>{state.temporaryPassword}</code>
      <p style={{marginTop:4,color:"#047857"}}>Share privately. User should change it after login.</p>
    </div>}
  </div>;
}

function AccessControlForm({ user }: { user: UserRow }) {
  const [state, action, pending] = useActionState(updateUserAccessAction, {} as UserActionState);
  return <form action={action} style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
    <input type="hidden" name="user_id" value={user.user_id}/><input type="hidden" name="society_id" value={user.society_id}/>
    <select name="membership_status" defaultValue={user.membership_status} aria-label="Membership status" style={{padding:7,border:"1px solid #cbd5e1",borderRadius:7}}><option value="invited">Invited</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
    <select name="account_status" defaultValue={user.account_status} aria-label="Account status" style={{padding:7,border:"1px solid #cbd5e1",borderRadius:7}}><option value="active">Active account</option><option value="suspended">Suspend account</option></select>
    <button className="row-more" title="Update access" aria-label="Update access" type="submit" disabled={pending}><RefreshCw size={15}/></button>
    {state.error && <small role="alert" style={{color:"#b91c1c"}}>{state.error}</small>}
    {state.success && <small role="status" style={{color:"#047857"}}>{state.success}</small>}
  </form>;
}

export default function UserManagement({ users, societies }: { users:UserRow[]; societies:SocietyOption[] }) {
  const [showInvite,setShowInvite]=useState(false);
  const [query,setQuery]=useState("");
  const filtered=users.filter(u=>[u.full_name,u.email,u.phone,u.society_name,u.role].join(" ").toLowerCase().includes(query.toLowerCase()));
  return <div>
    <section className="panel" style={{padding:24,marginBottom:18}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        <div><div className="eyebrow"><span className="live-dot"/> ACCESS & IDENTITY</div><h1 style={{marginTop:10}}>User Management</h1><p style={{color:"#64748b",marginTop:6}}>Invite users, assign societies and control access by role.</p></div>
        <button className="primary-button" onClick={()=>setShowInvite(true)}><Plus size={16}/> Create User</button>
      </div>
      <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:20}}>
        <div className="user-stat"><Users size={18}/><span>Total memberships</span><b>{users.length}</b></div>
        <div className="user-stat"><ShieldCheck size={18}/><span>Active access</span><b>{users.filter(u=>u.account_status==="active"&&u.membership_status==="active").length}</b></div>
        <div className="user-stat"><Mail size={18}/><span>Invitations pending</span><b>{users.filter(u=>u.membership_status==="invited").length}</b></div>
      </div>
    </section>
    {showInvite&&<InviteForm societies={societies} onCancel={()=>setShowInvite(false)}/>}
    <section className="panel" style={{padding:22}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:16}}>
        <h2>Society Users ({filtered.length})</h2>
        <label style={{display:"flex",alignItems:"center",gap:8,border:"1px solid #cbd5e1",borderRadius:8,padding:"8px 10px"}}><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search user, email, society..." style={{border:0,outline:0,minWidth:220}}/></label>
      </div>
      <div style={{overflowX:"auto"}}><table><thead><tr><th>User</th><th>Society</th><th>Role</th><th>Membership</th><th>Account</th><th>Access Control</th></tr></thead><tbody>
      {filtered.map(u=><tr key={u.user_id+u.society_id}><td><b>{u.full_name||"—"}</b><br/><small>{u.email||u.phone||"—"}</small></td><td>{u.society_name}</td><td>{u.role.replaceAll("_"," ")}</td><td>{u.membership_status}</td><td>{u.account_status}</td><td><AccessControlForm user={u}/><TemporaryPasswordControl user={u}/></td></tr>)}
      </tbody></table>{filtered.length===0&&<div className="empty-state"><UserRound size={22}/><p>{users.length===0?"No users assigned yet. Create the first invitation.":"No users match your search."}</p></div>}</div>
    </section>
    <p style={{fontSize:12,color:"#64748b",marginTop:12}}>Super Admin can invite users. Society assignment is recorded per membership. Account suspension blocks authentication; membership suspension removes access to that society.</p>
  </div>;
}
