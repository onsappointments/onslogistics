"use client";
import {useEffect,useState} from "react";
const base="/api/admin/social/outlook/grants";
export default function MailboxAccess(){
 const [data,setData]=useState(null),[employee,setEmployee]=useState(""),[address,setAddress]=useState(""),[rights,setRights]=useState({read:false,send:false,manage:false}),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 async function load(){
  const r=await fetch(base,{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error(d.error);setData(d);
  setEmployee(v=>d.users.some(u=>u._id===v)?v:d.users[0]?._id||"");setAddress(v=>d.mailboxes.some(m=>m.address===v)?v:d.mailboxes[0]?.address||"");
 }
 useEffect(()=>{load().catch(e=>setStatus(e.message));},[]);
 useEffect(()=>{const g=data?.grants.find(g=>g.userId===employee&&g.address===address);setRights({read:!!g?.read,send:!!g?.send,manage:!!g?.manage});},[data,employee,address]);
 const target=data?.users.find(u=>u._id===employee),box=data?.mailboxes.find(m=>m.address===address);
 async function save(){
  setBusy(true);setStatus("");try{const r=await fetch(base,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({userId:employee,address,...rights})});const d=await r.json();if(!r.ok)throw Error(d.error);await load();setStatus("Mailbox permissions saved.");}catch(e){setStatus(e.message);}finally{setBusy(false);}
 }
 return <section className="space-y-3 text-sm">
  <h3 className="font-semibold">Employee mailbox access</h3>
  {status&&<p role="status" className="border rounded p-2">{status}</p>}
  {data&&<><label className="block">Employee<select disabled={busy} className="block w-full border rounded p-2 mt-1" value={employee} onChange={e=>setEmployee(e.target.value)}>{data.users.map(u=><option key={u._id} value={u._id}>{u.fullName} · {u.adminType}</option>)}</select></label>
  <label className="block">Mailbox<select disabled={busy} className="block w-full border rounded p-2 mt-1" value={address} onChange={e=>setAddress(e.target.value)}>{data.mailboxes.map(m=><option key={m.address}>{m.address}</option>)}</select></label>
  <label className="flex gap-2"><input type="checkbox" disabled={busy} checked={rights.read} onChange={e=>setRights(r=>e.target.checked?{...r,read:true}:{read:false,send:false,manage:false})}/> Read and claim emails</label>
  <label className="flex gap-2"><input type="checkbox" disabled={busy||!rights.read||!box?.send} checked={rights.send} onChange={e=>setRights(r=>({...r,send:e.target.checked}))}/> Send and reply from this address</label>
  {data.isSuper&&target?.adminType==="manager"&&<label className="flex gap-2"><input type="checkbox" disabled={busy||!rights.read} checked={rights.manage} onChange={e=>setRights(r=>({...r,manage:e.target.checked}))}/> Delegate mailbox access to other employees</label>}
  <button disabled={busy||!employee||!address} onClick={save} className="bg-blue-600 text-white rounded px-3 py-2 disabled:opacity-50">Save permissions</button>
  <h4 className="font-medium mt-4">Current access for this employee</h4>
  {data.grants.filter(g=>g.userId===employee&&g.read).map(g=><div className="border rounded p-2 break-all" key={g.address}>{g.address}<div className="text-slate-500">Read{g.send?" · Send":""}{g.manage?" · Manage":""}</div></div>)}
  </>}
 </section>;
}
