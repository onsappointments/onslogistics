"use client";
import {useEffect,useState,useRef,useCallback} from "react";
import {Sparkles,RefreshCw,ShieldCheck,Mail,Clock} from "lucide-react";
const endpoint="/api/admin/ai/live",btn="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50",primary="rounded-lg bg-blue-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50";
const priorityColor={P1:"bg-red-50 text-red-800",P2:"bg-amber-50 text-amber-900",P3:"bg-blue-50 text-blue-800",P4:"bg-slate-100 text-slate-600"};
export default function LiveWorkspace(){
 const [data,setData]=useState(null),[error,setError]=useState(""),[filter,setFilter]=useState("all"),[category,setCategory]=useState("general"),[draft,setDraft]=useState(null),[busy,setBusy]=useState(false);
 const request=useRef(null);
 const load=useCallback(async(signal)=>{
  const r=await fetch(endpoint,{cache:"no-store",signal}),d=await r.json();
  if(!r.ok)throw Error(d.error||"Assistant unavailable.");
  if(!signal?.aborted){setData(d);setError("");}
 },[]);
 useEffect(()=>{const c=new AbortController();const refresh=()=>load(c.signal).catch(e=>{if(!c.signal.aborted){setData(null);setError(e.message);}});refresh();const t=setInterval(refresh,60000);return()=>{c.abort();clearInterval(t);request.current?.abort();};},[load]);
 const refresh=()=>load().catch(e=>{setData(null);setError(e.message);});
 async function generate(){
  if(request.current)return;const c=new AbortController();request.current=c;setBusy(true);setDraft(null);
  try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"template",id:category}),signal:c.signal}),d=await r.json();if(!r.ok)throw Error(d.error);if(!c.signal.aborted)setDraft(d);}
  catch(e){if(!c.signal.aborted)setError(e.message);}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 const tasks=data?.tasks||[],shown=tasks.filter(t=>filter==="all"||(filter==="mine"?t.assigned:filter==="unassigned"?!t.assigned:t.priority===filter));
 return <section className="mx-auto max-w-6xl space-y-5">
  <header className="rounded-2xl bg-slate-900 p-5 md:p-7 text-white flex flex-wrap items-center gap-4"><div className="rounded-xl bg-blue-600 p-3"><Sparkles size={27}/></div><div className="flex-1"><h1 className="text-2xl font-semibold">ONS Personal Assistant</h1><p className="text-sm text-slate-300 mt-1">Production · Authorized Outlook work queue</p></div><button className="rounded-lg border border-slate-500 px-3 py-2 text-sm" onClick={refresh}><RefreshCw size={16} className="inline mr-2"/>Refresh</button></header>
  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-950 text-sm flex gap-3"><ShieldCheck size={22} className="shrink-0"/><p>Priorities are calculated locally from imported email subjects and metadata. No real email information is transmitted to Gemini. Generic drafts use fixed prompts; review before using. No automatic sending or job updates.</p></div>
  {error&&<p role="alert" className="bg-red-50 text-red-800 p-3 rounded-lg">{error}</p>}
  {!data?<p className="text-slate-500">{error?"Check access or configuration.":"Loading authorized Outlook queue…"}</p>:<>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[[tasks.length,"Recent open emails"],[tasks.filter(t=>t.priority==="P1").length,"Potentially urgent"],[tasks.filter(t=>t.assigned).length,"Assigned to me"],[tasks.filter(t=>t.reminder).length,"Follow-ups due"]].map(([value,label])=><div key={label} className="bg-white rounded-xl border p-4"><p className="text-sm text-slate-500">{label}</p><p className="text-3xl font-semibold mt-1">{value}</p></div>)}</div>
  <div className="grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4">
   <div className="rounded-xl border bg-white p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-lg"><Mail className="inline mr-2" size={20}/>Email action centre</h2><select aria-label="Filter work queue" className="border rounded p-2 text-sm" value={filter} onChange={e=>setFilter(e.target.value)}>{[["all","All my work"],["mine","Assigned to me"],["unassigned","Unassigned"],["P1","Potentially urgent"],["P2","High priority"],["P3","Routine"],["P4","Informational"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
    <p className="text-xs text-slate-500">Latest 100 open imported emails across {data.mailboxes} authorized mailbox(es). Sync your inbox in the Outlook panel to retrieve new messages. These are suggestions, not verified deadlines.</p>
    {data.partial&&<p className="text-xs text-amber-800">More open emails exist; this is a bounded recent view.</p>}
    {!shown.length&&<p className="text-slate-500 text-sm">No matching emails in this work queue.</p>}
    {shown.map(t=><article key={t.id} className="border-t pt-3 space-y-1"><div className="flex flex-wrap items-center gap-2"><span className={"rounded px-2 py-1 text-xs font-semibold "+priorityColor[t.priority]}>{t.priority}</span><h3 className="font-medium break-words min-w-0 flex-1">{t.subject}</h3>{t.reminder&&<Clock size={16} className="text-amber-700"/>}</div><p className="text-xs text-slate-500 break-all">{t.mailbox} · {t.assigned?"Assigned to me":"Unassigned"} · {new Date(t.occurredAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p><p className="text-sm text-slate-600">{t.reason}</p><p className="text-xs text-slate-500">Find this subject in the Outlook panel to review, claim or reply.</p></article>)}
   </div>
   <div className="rounded-xl border bg-white p-4 space-y-3 self-start"><h2 className="font-semibold text-lg">Generic reply templates</h2><p className="text-xs text-slate-500">{data.templateMode==="gemini"?"Gemini configured":"Local fallback — Gemini settings not yet verified"}. No email content will be sent. Select a general response category.</p><select aria-label="Template type" className="w-full rounded-lg border p-2 text-sm" value={category} disabled={busy} onChange={e=>{setCategory(e.target.value);setDraft(null);}}><option value="general">General acknowledgement</option><option value="urgent">Urgent issue</option><option value="followup">Shipment/document follow-up</option></select><button className={primary} disabled={busy} onClick={generate}>{busy?"Preparing…":"Create generic draft"}</button>{draft&&<><textarea className="w-full border rounded-lg p-3 text-sm" rows={6} value={draft.result.text} onChange={e=>setDraft(v=>({...v,result:{text:e.target.value}}))}/><p className="text-xs text-slate-500">Review and customize in Outlook. Nothing is sent automatically.</p><button className={btn} onClick={()=>navigator.clipboard.writeText(draft.result.text).catch(()=>setError("Copy manually from the draft."))}>Copy draft</button></>}</div>
  </div></>}
 </section>;
}
