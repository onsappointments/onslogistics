"use client";
import {useState,useEffect,useRef} from "react";
const names={LDH:"Ludhiana / Main",DEL:"Delhi NCR"};
export default function OutlookPanel({mailboxes,canSync,canSend,mock,onImported,onClose}){
 const [branch,setBranch]=useState(mailboxes[0]?.branch||"LDH");
 const [tab,setTab]=useState(canSync?"sync":"compose");
 const [recipient,setRecipient]=useState("");
 const [subject,setSubject]=useState("");
 const [message,setMessage]=useState("");
 const [confirm,setConfirm]=useState(false);
 const [busy,setBusy]=useState(false);
 const running=useRef(false);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [sent,setSent]=useState([]);
 const active=mailboxes.find(m=>m.branch===branch);
 useEffect(()=>{
  if(tab!=="sent")return;
  const controller=new AbortController();
  fetch("/api/admin/social/outlook",{cache:"no-store",signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);setSent(d.sent||[]);}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
  return()=>controller.abort();
 },[tab]);
 async function act(action){
  if(running.current||!active)return;
  if(action==="compose"&&(!confirm||!canSend))return;
  running.current=true;setBusy(true);setError("");setNotice("");setConfirm(false);
  try{
   const res=await fetch("/api/admin/social/outlook",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,branch,...(action==="compose"?{recipient,subject,message,confirm:true}:{})})});
   const r=await res.json();
   if(!res.ok)throw Error(r.error||(r.state==="rejected"?"Microsoft rejected the email. Check permissions.":"Send outcome unconfirmed. Check Outlook before retrying."));
   if(action==="sync"){setNotice("Imported "+r.imported+" email(s); "+r.duplicates+" already imported; "+r.skipped+" skipped."+(r.truncated?" Only the latest 30 messages were scanned.":""));await onImported(branch);}
   else{setNotice(r.mock?"Simulated send recorded.":"Microsoft accepted the email. This does not confirm delivery.");setMessage("");setRecipient("");setSubject("");}
  }catch(e){setError(e.message);}finally{running.current=false;setBusy(false);}
 }
 return <section className="bg-white border rounded-xl p-4 space-y-4">
  <div className="flex justify-between items-center"><h2 className="font-semibold">Outlook mailbox</h2><button disabled={busy} onClick={onClose} className="text-sm text-slate-600">Close</button></div>
  {mock&&<p className="bg-amber-50 text-amber-900 p-3 rounded text-sm">Preview simulation: no real mailbox is read and no real email is sent.</p>}
  <div className="flex flex-wrap gap-2">{[[ "sync","Sync inbox",canSync],["compose","Compose",true],["sent","ERP sent emails",true]].filter(t=>t[2]).map(([k,l])=><button key={k} disabled={busy} onClick={()=>{setTab(k);setError("");setConfirm(false);}} className={"rounded-lg border px-3 py-2 text-sm "+(tab===k?"bg-blue-600 text-white":"bg-white")}>{l}</button>)}</div>
  <label className="block text-sm">Mailbox <select disabled={busy} value={branch} onChange={e=>{setBranch(e.target.value);setConfirm(false);}} className="ml-2 border rounded p-2">{mailboxes.map(m=><option key={m.branch} value={m.branch}>{names[m.branch]} · {m.address}</option>)}</select></label>
  {notice&&<p role="status" className="text-sm text-green-800 bg-green-50 p-3 rounded">{notice}</p>}
  {error&&<p role="alert" className="text-sm text-red-800 bg-red-50 p-3 rounded">{error}</p>}
  {tab==="sync"&&canSync&&<><p className="text-sm text-slate-600">Import the latest 30 inbox emails into enquiries. Mailbox read/unread state is unchanged.</p><button disabled={busy} onClick={()=>act("sync")} className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50">{busy?"Importing…":"Import emails"}</button></>}
  {tab==="compose"&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();act("compose");}}>
    {!canSend&&<p className="text-sm text-slate-600">Outlook sending is disabled.</p>}
    <label className="block text-sm">To <input required type="email" maxLength={254} value={recipient} disabled={busy||!canSend} onChange={e=>{setRecipient(e.target.value);setConfirm(false);}} className="block w-full mt-1 border rounded p-2"/></label>
    <label className="block text-sm">Subject <input required maxLength={300} value={subject} disabled={busy||!canSend} onChange={e=>{setSubject(e.target.value);setConfirm(false);}} className="block w-full mt-1 border rounded p-2"/></label>
    <label className="block text-sm">Message <textarea required rows={5} maxLength={10000} value={message} disabled={busy||!canSend} onChange={e=>{setMessage(e.target.value);setConfirm(false);}} className="block w-full mt-1 border rounded p-2"/></label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirm} disabled={busy||!canSend} onChange={e=>setConfirm(e.target.checked)}/> Confirm sending this email from {active?.address}.</label>
    <button type="submit" disabled={busy||!canSend||!confirm||!recipient||!subject.trim()||!message.trim()} className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50">{busy?"Sending…":mock?"Simulate send":"Send email"}</button>
  </form>}
  {tab==="sent"&&<div className="space-y-2"><p className="text-xs text-slate-500">Latest newly composed emails recorded by ERP; replies are in their enquiry threads.</p>{sent.filter(x=>x.branch===branch).map(x=><details key={x._id} className="border rounded p-3"><summary className="text-sm font-medium break-words">{x.subject} · {x.mock?"Simulated":x.state==="sent"?"Accepted":x.state}</summary><p className="text-xs text-slate-500 break-all">To: {x.recipient} · {x.ownerName}</p><p className="text-sm whitespace-pre-wrap break-words mt-2">{x.content}</p></details>)}{!sent.some(x=>x.branch===branch)&&<p className="text-sm text-slate-500">No composed emails recorded.</p>}</div>}
 </section>
}
