"use client";
import {useEffect,useState,useRef,useCallback} from "react";
import {Sparkles,RefreshCw,ShieldCheck,Clock,CheckCircle2,Inbox,Search,Mail,ChevronDown} from "lucide-react";
import MailReader from "../social/MailReader";
import Link from "next/link";
const endpoint="/api/admin/ai/live";
const btn="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50";
const primary="rounded-lg bg-blue-700 text-white px-3 py-2 text-sm font-semibold hover:bg-blue-800 disabled:opacity-50";
const priorityColor={P1:"bg-red-100 text-red-800",P2:"bg-amber-100 text-amber-900",P3:"bg-blue-100 text-blue-800"};
const priorityLabel={P1:"Urgent",P2:"High",P3:"Routine"};
const stateLabel={open:"Action needed",waiting:"Awaiting response",review:"Verify response",done:"Completed",snoozed:"Snoozed"};
const fmt=(t,dateOnly=false)=>t?new Date(t).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",...(!dateOnly?{timeStyle:"short"}:{})}):"";
const categories={all:"All actions",documents:"Documents",quote:"Quotations",customs:"Customs",booking:"Bookings",payment:"Payments",status:"Shipment updates",deadline:"Deadlines",action:"Other requests"};
export default function LiveWorkspace(){
 const [data,setData]=useState(null),[error,setError]=useState(""),[filter,setFilter]=useState("active"),[kind,setKind]=useState("all"),[search,setSearch]=useState(""),[busy,setBusy]=useState(false),[selected,setSelected]=useState(null),[draft,setDraft]=useState(null),[source,setSource]=useState(false),[page,setPage]=useState(1),[checklist,setChecklist]=useState(null);
 const request=useRef(null),loadRef=useRef(null);
 const load=useCallback(async()=>{
  loadRef.current?.abort();const c=new AbortController();loadRef.current=c;
  try{const r=await fetch(endpoint,{cache:"no-store",signal:c.signal}),d=await r.json();if(!r.ok)throw Error(d.error||"Assistant unavailable.");if(!c.signal.aborted){setData(d);setError("");}}
  catch(e){if(!c.signal.aborted){setData(null);setDraft(null);setSource(false);setError(e.message);}}
 },[]);
 useEffect(()=>{load();const t=setInterval(load,90000);return()=>{clearInterval(t);loadRef.current?.abort();request.current?.abort();};},[load]);
 useEffect(()=>{setPage(1);},[filter,kind,search]);
 const tasks=data?.tasks||[],active=tasks.filter(t=>!["done","snoozed"].includes(t.state)),mine=active.filter(t=>t.assigned);
 const shown=tasks.filter(t=>(filter==="all"||(filter==="active"?!["done","snoozed"].includes(t.state):filter==="urgent"?t.priority==="P1"&&!["done","snoozed"].includes(t.state):filter==="due"?t.reminder:filter==="mine"?t.assigned&&!["done","snoozed"].includes(t.state):t.state===filter))&&(kind==="all"||t.kind===kind)&&(!search||[t.title,t.subject,t.evidence,t.mailbox,...t.refs].join(" ").toLowerCase().includes(search.toLowerCase())));
 const task=tasks.find(t=>t.id===selected);
 useEffect(()=>{setDraft(null);setSource(false);setChecklist(null);},[selected,task?.revision]);
 async function act(t,action){
  if(request.current)return;const c=new AbortController();request.current=c;setBusy(true);setError("");
  try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,id:t.id,revision:t.revision,version:t.version}),signal:c.signal}),d=await r.json();if(!r.ok)throw Error(d.error);if(!c.signal.aborted){if(action==="draft")setDraft({id:t.id,revision:t.revision,text:d.text});else await load();}}
  catch(e){if(!c.signal.aborted)setError(e.message);}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 async function guide(t){
  if(request.current)return;const c=new AbortController();request.current=c;setBusy(true);setError("");
  try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"checklist",id:t.kind}),signal:c.signal}),d=await r.json();if(!r.ok)throw Error(d.error);if(!c.signal.aborted)setChecklist({id:t.id,revision:t.revision,text:d.result.text,mode:d.mode});}
  catch(e){if(!c.signal.aborted)setError(e.message);}
  finally{if(request.current===c){request.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 return <section className="mx-auto max-w-7xl space-y-5 pb-12">
  <header className="rounded-2xl bg-slate-900 p-6 text-white flex flex-wrap items-center gap-4"><div className="rounded-xl bg-blue-600 p-3"><Sparkles size={29}/></div><div className="flex-1 min-w-0"><h1 className="text-2xl font-semibold">ONS Personal Assistant</h1><p className="text-sm text-slate-300 mt-1">Your work, follow-ups and commitments</p></div><button className="rounded-lg border border-slate-500 px-3 py-2 text-sm" disabled={busy} onClick={load}><RefreshCw size={16} className="inline mr-2"/>Refresh</button></header>
  {error&&<p role="alert" className="bg-red-50 text-red-800 p-3 rounded-lg">{error}</p>}
  {data?.demo&&<div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">Synthetic preview only — fictional emails and tasks. No company data or Outlook access.</div>}
  {!data?<p className="text-slate-500">{error?"Check access or configuration.":"Organizing your authorized email conversations…"}</p>:<>
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[[active.filter(t=>t.priority==="P1").length,"Urgent","urgent","text-red-700"],[active.filter(t=>t.state==="open"||t.state==="review").length,"Actions to review","active","text-slate-900"],[active.filter(t=>t.state==="waiting").length,"Awaiting response","waiting","text-amber-800"],[active.filter(t=>t.reminder).length,"Follow-ups due","due","text-blue-700"]].map(([value,label,f,color])=><button key={f} onClick={()=>setFilter(f)} className={"text-left bg-white rounded-xl border p-4 hover:border-blue-400 "+(filter===f?"ring-2 ring-blue-200":"")}><p className="text-sm text-slate-600">{label}</p><p className={"text-3xl font-semibold mt-1 "+color}>{value}</p></button>)}</div>
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold text-xl">Work plan</h2><p className="text-sm text-slate-500">{mine.length} assigned to you · {data.mailboxes} authorized mailbox(es)</p></div><span className="text-xs text-slate-500 flex items-center gap-1"><ShieldCheck size={15}/> Local analysis only</span></div>
  <div className="rounded-xl border bg-white p-3 flex flex-wrap gap-2 items-center"><label className="flex items-center gap-2 flex-1 min-w-48 border rounded-lg px-3"><Search size={17} className="text-slate-400"/><input className="w-full py-2 text-sm outline-none" placeholder="Find tasks, documents, job references…" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Work status" className="border rounded-lg p-2 text-sm" value={filter} onChange={e=>setFilter(e.target.value)}>{[["active","All active work"],["urgent","Urgent"],["due","Reminders due"],["mine","Assigned to me"],["open","Action needed"],["waiting","Awaiting response"],["review","Verify response"],["done","Completed"],["snoozed","Snoozed"],["all","All tasks"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><select aria-label="Task category" className="border rounded-lg p-2 text-sm" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(categories).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
  <div className="grid xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4">
   <div className="space-y-2 min-w-0">
    {!shown.length&&<div className="bg-white border rounded-xl p-8 text-center text-slate-500"><Inbox className="mx-auto mb-3" size={30}/><p>No matching actions found.</p><p className="text-xs mt-1">Import recent emails in Outlook to refresh the work plan.</p></div>}
    {shown.slice((page-1)*30,page*30).map(t=><button key={t.id} type="button" onClick={()=>setSelected(t.id)} className={"block w-full text-left bg-white rounded-xl border p-4 hover:border-blue-400 "+(selected===t.id?"ring-2 ring-blue-300 border-blue-300":"")}><div className="flex flex-wrap items-center gap-2"><span className={"rounded px-2 py-1 text-xs font-semibold "+priorityColor[t.priority]}>{priorityLabel[t.priority]}</span><span className="text-xs text-slate-600">{stateLabel[t.state]}</span>{t.reminder&&<Clock size={15} className="text-amber-700"/>}</div><h3 className={"font-semibold mt-2 break-words "+(t.state==="done"?"line-through text-slate-500":"")}>{t.title}</h3><p className="text-sm text-slate-600 truncate mt-1">{t.subject}</p><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 mt-2"><span>{t.relatedCount} related entries</span><span>{t.assigned?"Assigned to me":"Shared mailbox"}</span>{t.deadline&&<span className="font-medium text-amber-800">Due {fmt(t.deadline,t.dayOnly)}</span>}{t.changed&&<span className="text-blue-700">New evidence</span>}</div></button>)}
    {shown.length>30&&<div className="flex justify-between items-center text-sm"><button className={btn} disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>{page} / {Math.ceil(shown.length/30)}</span><button className={btn} disabled={page*30>=shown.length} onClick={()=>setPage(p=>p+1)}>Next</button></div>}
   </div>
   <div className="min-w-0 self-start bg-white rounded-xl border p-5 space-y-4 xl:sticky xl:top-4">
   {task?<><div className="flex items-start gap-2"><div className="flex-1 min-w-0"><h3 className="text-lg font-semibold break-words">{task.title}</h3><p className="text-sm text-slate-500 break-words">{task.subject}</p></div><button aria-label="Close task" className="text-sm text-slate-500" onClick={()=>setSelected(null)}>Close</button></div>
   <div className="rounded-lg border bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500 mb-1">Why this action was identified</p><p className="text-sm">{task.reason}</p><blockquote className="border-l-2 border-blue-400 pl-3 mt-3 text-sm whitespace-pre-wrap break-words">{task.evidence}</blockquote><p className="text-xs text-slate-500 mt-2">{fmt(task.sourceAt)} · {task.mailbox}</p></div>
   {task.deadline&&<p className="text-sm font-medium text-amber-800 flex items-center gap-2"><Clock size={16}/> Suggested deadline: {fmt(task.deadline,task.dayOnly)}{!task.dayOnly?" IST (verify timezone)":""}</p>}
   {task.refs.length>0&&<div><p className="text-xs text-slate-500">Possible ERP references — verify before matching</p><div className="flex flex-wrap gap-1 mt-1">{task.refs.map(r=><span key={r} className="rounded bg-slate-100 px-2 py-1 text-xs font-mono break-all">{r}</span>)}</div></div>}
   {task.job&&<Link className="block rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-sm font-medium text-blue-800" href={"/dashboard/admin/jobs/"+task.job.id}>Possible matching ERP job: {task.job.label} · {task.job.status} — verify</Link>}
   {task.limited&&<p className="text-xs text-amber-800">Saved email text is incomplete. Open the original before acting.</p>}
   {task.snoozeUntil&&<p className="text-sm text-slate-600">Snoozed until {fmt(task.snoozeUntil)}</p>}
   <div className="flex flex-wrap gap-2">
    {task.state!=="done"?<button className={primary} disabled={busy} onClick={()=>act(task,"done")}><CheckCircle2 size={15} className="inline mr-1"/>Complete</button>:<button className={primary} disabled={busy} onClick={()=>act(task,"open")}>Reopen</button>}
    {task.state!=="done"&&<><button className={btn} disabled={busy} onClick={()=>act(task,"waiting")}>Await response</button><button className={btn} disabled={busy} onClick={()=>act(task,"snooze")}>Snooze 1 hour</button>{task.state!=="open"&&<button className={btn} disabled={busy} onClick={()=>act(task,"open")}>Action needed</button>}</>}
   </div>
   {!data.demo&&<div className="border-t pt-3 space-y-2"><button className={btn} onClick={()=>setSource(v=>!v)}><Mail size={15} className="inline mr-1"/>{source?"Hide original email":"Open source email"}<ChevronDown size={14} className="inline ml-1"/></button>{source&&<MailReader key={task.evidenceId} id={task.evidenceId} content={task.evidence} truncated={true}/>}</div>}
   <div className="border-t pt-3 space-y-2"><button className={btn} disabled={busy} onClick={()=>act(task,"draft")}>Prepare contextual draft</button>{draft?.id===task.id&&draft?.revision===task.revision&&<><textarea aria-label="Suggested reply" className="w-full border rounded-lg p-3 text-sm" rows={7} value={draft.text} onChange={e=>setDraft(d=>({...d,text:e.target.value}))}/><p className="text-xs text-slate-500">Local draft based on the task. Review, customize and send manually.</p><button className={btn} onClick={()=>navigator.clipboard.writeText(draft.text).catch(()=>setError("Copy manually from the draft."))}>Copy draft</button></>}</div>
   <div className="border-t pt-3 space-y-2"><button className={btn} disabled={busy} onClick={()=>guide(task)}>Get workflow checklist {data.templateMode==="gemini"?"(Gemini)": "(local)"}</button>{checklist?.id===task.id&&checklist?.revision===task.revision&&<div className="rounded-lg bg-slate-50 border p-3"><p className="text-xs text-slate-500 mb-2">{checklist.mode==="gemini"?"Gemini":"Local"} · Generic guidance only, not based on your actual email or job</p><p className="text-sm whitespace-pre-wrap break-words">{checklist.text}</p></div>}</div>
   </>:<div className="py-8 text-center text-slate-500"><Sparkles className="mx-auto text-blue-600 mb-3" size={28}/><p>Select a task to review its evidence and next actions.</p></div>}
   </div>
  </div>
  <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-slate-700"><ShieldCheck size={16} className="inline mr-2"/>Work is inferred locally from the latest 400 eligible imported messages and ERP replies; native Outlook sent mail and attachment contents are not analyzed. All inferred deadlines, actions and job matches need review. Task decisions are private to each admin. No real email content is sent to Gemini. {data.matchLimited?" Job matching temporarily limited.":""} {data.partial?"The source window is bounded; some older work may be outside this view.":""}</div>
  </>}
 </section>;
}
