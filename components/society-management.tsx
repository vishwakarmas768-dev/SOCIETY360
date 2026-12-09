"use client";

import { useActionState, useState } from "react";
import { saveSocietyAction, type SocietyFormState } from "@/app/actions/societies";
import { Plus, Search, Pencil, Eye, X, Building2 } from "lucide-react";

export type SocietyDetails = {
  id: string; name: string; slug: string; registration_number: string | null;
  contact_person_name: string | null; contact_phone: string | null; contact_email: string | null;
  address_line1: string | null; address_line2: string | null; city: string | null; state: string | null;
  postal_code: string | null; service_start_date: string | null;
  status: "onboarding" | "active" | "suspended" | "archived"; notes: string | null;
};

const empty: SocietyDetails = {
  id:"", name:"", slug:"", registration_number:"", contact_person_name:"", contact_phone:"",
  contact_email:"", address_line1:"", address_line2:"", city:"", state:"", postal_code:"",
  service_start_date:"", status:"onboarding", notes:""
};

function SocietyForm({ initial, onCancel }: { initial: SocietyDetails; onCancel: () => void }) {
  const [state, action, pending] = useActionState(saveSocietyAction, {} as SocietyFormState);
  return <form action={action} className="panel" style={{padding:24, marginBottom:20}}>
    <input type="hidden" name="id" value={initial.id}/>
    <input type="hidden" name="slug" value={initial.slug}/>
    <h2 style={{marginBottom:18}}>{initial.id ? "Edit Society" : "Register New Society"}</h2>
    {state.error && <p role="alert" style={{color:"#b91c1c",marginBottom:12}}>{state.error}</p>}
    {state.success && <p role="status" style={{color:"#047857",marginBottom:12}}>{state.success}</p>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14}}>
      {([
        ["name","Society Name *","text"],["registration_number","Registration Number","text"],
        ["contact_person_name","Contact Person","text"],["contact_phone","Mobile Number","tel"],
        ["contact_email","Email","email"],["address_line1","Address Line 1","text"],
        ["address_line2","Address Line 2","text"],["city","City","text"],["state","State","text"],
        ["postal_code","PIN Code","text"],["service_start_date","Service Start Date","date"]
      ] as const).map(([key,label,type])=><label key={key} style={{display:"grid",gap:6,fontSize:13,color:"#475569"}}>
        {label}<input name={key} type={type} required={key==="name"} defaultValue={String(initial[key] ?? "")}
          style={{border:"1px solid #cbd5e1",borderRadius:8,padding:"11px 12px",font:"inherit",color:"#0f172a"}}/>
      </label>)}
      <label style={{display:"grid",gap:6,fontSize:13,color:"#475569"}}>Status
        <select name="status" defaultValue={initial.status} style={{border:"1px solid #cbd5e1",borderRadius:8,padding:11}}>
          <option value="onboarding">Onboarding</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="archived">Archived</option>
        </select>
      </label>
      <label style={{display:"grid",gap:6,fontSize:13,color:"#475569",gridColumn:"1 / -1"}}>Remarks
        <textarea name="notes" defaultValue={initial.notes ?? ""} rows={3} style={{border:"1px solid #cbd5e1",borderRadius:8,padding:11,font:"inherit"}}/>
      </label>
    </div>
    <div style={{display:"flex",gap:10,marginTop:18}}>
      <button className="primary-button" type="submit" disabled={pending}>{pending ? "Saving..." : "Save Society"}</button>
      <button type="button" onClick={onCancel} style={{border:"1px solid #cbd5e1",borderRadius:8,padding:"10px 14px",background:"white"}}>Cancel</button>
    </div>
  </form>;
}

export default function SocietyManagement({ societies }: { societies: SocietyDetails[] }) {
  const [editing, setEditing] = useState<SocietyDetails | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState<SocietyDetails | null>(null);
  const filtered = societies.filter(s => [s.name,s.registration_number,s.city,s.state,s.contact_person_name].join(" ").toLowerCase().includes(query.toLowerCase()));
  const status = (s: SocietyDetails["status"]) => s[0].toUpperCase()+s.slice(1);
  return <div>
    <div className="panel" style={{padding:24,marginBottom:18}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        <div><div className="eyebrow"><span className="live-dot"/> SOCIETY DIRECTORY</div><h1 style={{marginTop:10}}>Society Management</h1><p style={{color:"#64748b",marginTop:6}}>Register and maintain society records.</p></div>
        <button className="primary-button" onClick={()=>{setEditing(null);setShowForm(true)}}><Plus size={16}/> Add New Society</button>
      </div>
    </div>
    {showForm && <SocietyForm key={editing?.id ?? "new"} initial={editing ?? empty} onCancel={()=>setShowForm(false)}/>}
    {viewing && <div role="dialog" aria-modal="true" aria-label="Society details" style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(15,23,42,.45)",display:"grid",placeItems:"center",padding:20}} onClick={()=>setViewing(null)}>
      <div className="panel" style={{width:"min(760px,100%)",maxHeight:"85vh",overflowY:"auto",padding:24}} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:18}}>
          <div><div className="eyebrow">SOCIETY PROFILE</div><h2 style={{marginTop:8}}>{viewing.name}</h2></div>
          <button className="row-more" aria-label="Close details" onClick={()=>setViewing(null)}><X size={18}/></button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:14}}>
          {([
            ["Registration Number",viewing.registration_number],["Contact Person",viewing.contact_person_name],
            ["Mobile Number",viewing.contact_phone],["Email",viewing.contact_email],
            ["Address", [viewing.address_line1,viewing.address_line2].filter(Boolean).join(", ")],
            ["City",viewing.city],["State",viewing.state],["PIN Code",viewing.postal_code],
            ["Service Start Date",viewing.service_start_date],["Status",status(viewing.status)],["Remarks",viewing.notes]
          ] as [string,string|null|undefined][]).map(([label,value])=><div key={label} style={{padding:12,border:"1px solid #e2e8f0",borderRadius:10}}>
            <small style={{color:"#64748b"}}>{label}</small><div style={{fontWeight:600,marginTop:5,overflowWrap:"anywhere"}}>{value || "—"}</div>
          </div>)}
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",marginTop:18}}>
          <button className="primary-button" onClick={()=>{setEditing(viewing);setShowForm(true);setViewing(null)}}><Pencil size={15}/> Edit Society</button>
        </div>
      </div>
    </div>}
    <div className="panel" style={{padding:22}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:16}}>
        <h2>Registered Societies ({filtered.length})</h2>
        <label style={{display:"flex",alignItems:"center",gap:8,border:"1px solid #cbd5e1",borderRadius:8,padding:"8px 10px"}}><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, city, registration no." style={{border:0,outline:0,minWidth:220}}/></label>
      </div>
      <div style={{overflowX:"auto"}}><table><thead><tr><th>Society</th><th>Contact</th><th>Location</th><th>Status</th><th>Service Start</th><th>Actions</th></tr></thead><tbody>
        {filtered.map(s=><tr key={s.id}><td><b>{s.name}</b><br/><small>{s.registration_number || "Registration no. not added"}</small></td><td>{s.contact_person_name || "—"}<br/><small>{s.contact_phone || s.contact_email || "—"}</small></td><td>{[s.city,s.state].filter(Boolean).join(", ") || "—"}<br/><small>{s.postal_code || ""}</small></td><td>{status(s.status)}</td><td>{s.service_start_date || "—"}</td><td><div style={{display:"flex",gap:8}}><button className="row-more" aria-label={"View "+s.name} title="View details" onClick={()=>setViewing(s)}><Eye size={16}/></button><button className="row-more" aria-label={"Edit "+s.name} title="Edit society" onClick={()=>{setEditing(s);setShowForm(true);setViewing(null)}}><Pencil size={16}/></button></div></td></tr>)}
      </tbody></table>{filtered.length===0 && <div className="empty-state"><Building2 size={22}/><p>No society records found. Add your first society.</p></div>}</div>
    </div>
  </div>;
}
