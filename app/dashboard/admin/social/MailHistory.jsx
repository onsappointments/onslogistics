"use client";
import {useEffect,useRef,useState} from "react";
const endpoint="/api/admin/social/outlook/history";
const today=()=>new Date().toISOString().slice(0,10);
const monthAgo=()=>new Date(Date.now()-30*86400000).toISOString().slice(0,10);
export default function MailHistory({mailbox,onOpen}){
 const [from,setFrom]=useState(monthAgo),[to,setTo]=useState(today),[results,setResults]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const controller=useRef(null);
 useEffect(()=>()=>controller.current?.abort(),[]);
 async function run(action,extra={}){
  if(busy)return;controller.current?.abort();const c=new AbortController();controller.current=c;
  setBusy(true);setError("");
  try{
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,mailbox,from,to,...extra}),signal:c.signal});
   const d=await r.json();if(!r.ok)throw Error(d.error);
   if(c.signal.aborted)return;
   if(action==="open")onOpen(d.id);else setResults(d);
  }catch(e){if(!c.signal.aborted)setError(e.message);}finally{if(!c.signal.aborted)setBusy(false);}
 }
 return <section className="space-y-3">
  <h3 className="font-semibold">Search Outlook history</h3>
  <p className="text-xs text-slate-600">Search up to 31 days at a time across accessible Outlook folders (including archived or deleted items still in the mailbox). Results are not saved until you open one in ERP. Dates are UTC.</p>
  <form className="space-y-2" onSubmit={e=>{e.preventDefault();run("search");}}>
   <div className="grid grid-cols-2 gap-2"><label className="text-xs">From<input type="date" required max={today()} value={from} disabled={busy} onChange={e=>{setFrom(e.target.value);setResults(null);}} className="w-full border rounded p-2"/></label><label className="text-xs">Through<input type="date" required min={from} max={today()} value={to} disabled={busy} onChange={e=>{setTo(e.target.value);setResults(null);}} className="w-full border rounded p-2"/></label></div>
   <button disabled={busy||!mailbox} className="bg-blue-600 text-white rounded px-3 py-2 text-sm disabled:opacity-50">{busy?"Loading…":"Find emails"}</button>
  </form>
  {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
  {results&&<><p className="text-xs text-slate-500">{results.rows.length} incoming email(s) on this page.</p>{results.rows.map(r=><article key={r.externalId} className="border rounded-lg p-3 space-y-1"><p className="font-medium text-sm break-words">{r.subject}</p><p className="text-xs break-all">{r.senderName} · {r.senderId}</p><p className="text-xs text-slate-500">{new Date(r.occurredAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p><p className="text-sm break-words line-clamp-3">{r.content}</p>{r.hasAttachment&&<p className="text-xs text-slate-500">Contains attachments</p>}<button disabled={busy} className="text-sm text-blue-700 font-medium disabled:opacity-50" onClick={()=>run("open",{externalId:r.externalId})}>Open in ERP</button></article>)}
  {results.cursor?<button disabled={busy} className="border rounded p-2 text-sm" onClick={()=>run("search",{cursor:results.cursor})}>Next results</button>:results.more?<p className="text-xs text-slate-500">More results exist. Narrow the date range to continue.</p>:null}</>}
 </section>;
}
