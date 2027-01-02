"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {useSession} from "next-auth/react";
import LiveWorkspace from "./LiveWorkspace";
import {Sparkles,ClipboardCheck,Clock,Mail,MessageSquare,FileCheck,RefreshCw,ShieldCheck} from "lucide-react";

const endpoint="/api/admin/ai";
const btn="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50";
const primary="rounded-lg bg-blue-700 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-800 disabled:opacity-50";
const box="rounded-xl border bg-white p-4 md:p-5 space-y-3";
const label={priorities:"What should I do first?", "pending-documents":"Which documents are pending?", "shipment-update":"What is the shipment update?"};
const fmt=t=>t?new Date(t).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}):"No confirmed deadline";
export default function PaPage(){
 const {data:session,status}=useSession();
 if(status==="loading")return <p className="p-6">Loading assistant…</p>;
 if(session?.user?.role!=="admin")return <p className="p-6">Administrator access required.</p>;
 return <ModeWorkspace key={session.user.id}/>;
}
function ModeWorkspace(){
 const [mode,setMode]=useState(null);
 useEffect(()=>{const c=new AbortController();fetch("/api/admin/ai/live?capability=true",{cache:"no-store",signal:c.signal}).then(r=>{if(!c.signal.aborted)setMode(r.ok?"live":"preview");}).catch(()=>{if(!c.signal.aborted)setMode("preview");});return()=>c.abort();},[]);
 if(!mode)return <p className="p-6">Loading assistant…</p>;
 return mode==="live"?<LiveWorkspace/>:<Workspace/>;
}
function Workspace(){
 const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [tone,setTone]=useState("professional"),[notify,setNotify]=useState(true),[replyId,setReplyId]=useState("freight"),[draft,setDraft]=useState(null),[answer,setAnswer]=useState(null),[proposal,setProposal]=useState(null),[analysis,setAnalysis]=useState(null);
 const mounted=useRef(true),lock=useRef(false);
 const load=useCallback(async(signal)=>{
  const res=await fetch(endpoint,{cache:"no-store",signal}),j=await res.json();
  if(!res.ok)throw Error(j.error||"Assistant unavailable.");
  if(mounted.current&&!signal?.aborted){setData(j);setTone(j.profile.tone);setNotify(j.profile.reminders);}
 },[]);
 useEffect(()=>{mounted.current=true;const ctl=new AbortController();load(ctl.signal).catch(e=>{if(!ctl.signal.aborted)setError(e.message);});return()=>{mounted.current=false;ctl.abort();};},[load]);
 async function act(payload,onResult){
  if(lock.current)return;lock.current=true;setBusy(true);setError("");
  try{const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const j=await res.json();if(!res.ok)throw Error(j.error||"Assistant unavailable.");if(mounted.current){onResult?.(j);await load();}}
  catch(e){if(mounted.current)setError(e.message);}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 const refresh=()=>{if(lock.current)return;setError("");load().catch(e=>setError(e.message));};
 const tasks=[...(data?.tasks||[])].sort((a,b)=>a.priority.localeCompare(b.priority));
 const open=tasks.filter(t=>t.state!=="completed");
 return <section className="mx-auto max-w-6xl space-y-5">
  <header className="rounded-2xl bg-slate-900 p-5 md:p-7 text-white flex flex-wrap items-center gap-4">
   <div className="rounded-xl bg-blue-600 p-3"><Sparkles size={27}/></div>
   <div className="flex-1 min-w-0"><h1 className="text-2xl font-semibold">ONS Personal Assistant</h1><p className="text-sm text-slate-300 mt-1">Private work centre · Synthetic preview only</p></div>
   <button type="button" onClick={refresh} disabled={busy} className="rounded-lg border border-slate-500 px-3 py-2 text-sm"><RefreshCw size={16} className="inline mr-2"/>Refresh</button>
  </header>
  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 flex gap-3"><ShieldCheck size={22} className="shrink-0"/><p><strong>No live company data.</strong> This pilot analyzes built-in fictional email and document examples. It cannot access real Outlook, send messages or edit any ERP job. Reminders are calculated when the dashboard is refreshed.</p></div>
  {error&&<p role="alert" className="bg-red-50 text-red-800 border border-red-200 p-3 rounded-lg text-sm">{error}</p>}
  {!data?<p className="text-slate-500">{error?"Check the preview configuration and refresh.":"Loading your workspace…"}</p>:<>
   <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
    {[[open.length,"Open tasks"],[open.filter(t=>t.priority==="P1").length,"Critical"],[data.reminders.length,"Reminders due"],[tasks.filter(t=>t.state==="completed").length,"Completed"]].map(([val,name])=><div key={name} className="bg-white rounded-xl border p-4"><p className="text-sm text-slate-500">{name}</p><p className="text-3xl font-semibold mt-1 tabular-nums">{val}</p></div>)}
   </div>
   <div className="rounded-xl border bg-white p-4 flex flex-wrap gap-3 items-center">
    <span className="font-semibold text-sm">{data.mode==="gemini"?"Gemini free-tier pilot configured":"Deterministic demo mode"}</span><span className="text-xs text-slate-500 flex-1">{data.reason||"Only fixed synthetic prompts; no automatic paid fallback."}</span>
    {data.usage&&<span className="text-sm text-blue-800 font-medium">{data.usage.requests}/{data.usage.limit} reserved requests today (Pacific)</span>}
   </div>
   <div className="grid xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4">
    <div className="space-y-4">
     <div className={box}>
      <div className="flex justify-between flex-wrap items-center gap-3"><h2 className="font-semibold text-lg flex items-center gap-2"><ClipboardCheck size={20}/> Priority tasks</h2><button className={primary} disabled={busy} onClick={()=>act({action:"analyze"},j=>setAnalysis(j.analysis))}>{busy?"Working…":"Analyze sample inbox"}</button></div>
      {!tasks.length&&<p className="text-slate-500 text-sm">Analyze the fictional inbox to generate your first tasks.</p>}
      {tasks.map(t=><div key={t.id} className="border-t pt-3 space-y-2"><div className="flex flex-wrap items-center gap-2"><span className={"px-2 py-1 text-xs font-semibold rounded "+(t.priority==="P1"?"bg-red-100 text-red-800":"bg-amber-100 text-amber-900")}>{t.priority}</span><span className={"font-medium "+(t.state==="completed"?"line-through text-slate-500":"")}>{t.title}</span><span className="ml-auto text-xs text-slate-500">{t.state}</span></div><p className="text-xs text-slate-500">{t.source} · {fmt(t.dueAt)}{t.state==="snoozed"?" · Snoozed until "+fmt(t.remindAt):""}</p><div className="flex gap-2">{(t.state==="completed"?["reopen"]:["complete","snooze"]).map(change=><button key={change} className={btn} disabled={busy} onClick={()=>act({action:"task",id:t.id,change,version:t.version})}>{change==="snooze"?"Snooze 1h":change==="complete"?"Complete":"Reopen"}</button>)}</div></div>)}
      {analysis&&analysis.some(x=>x.needsReview)&&<p className="text-xs text-amber-800">Some model classifications disagreed with the fixture labels and were held for review.</p>}
      <details className="border-t pt-3"><summary className="text-sm cursor-pointer text-blue-700 font-medium">View fictional source emails</summary>{data.fixtures.map(f=><div key={f.id} className="mt-3 bg-slate-50 p-3 rounded-lg"><p className="font-medium text-sm">{f.subject}</p><p className="text-xs text-slate-600 mt-1">{f.body}</p></div>)}</details>
     </div>
     <div className={box}>
      <h2 className="font-semibold text-lg flex items-center gap-2"><FileCheck size={20}/> Document & job matching</h2>
      <p className="text-sm text-slate-500">Extract fields from the fictional document and compare with demo job DEMO-001. No real job is queried or changed.</p>
      <button className={primary} disabled={busy} onClick={()=>act({action:"extract"},j=>setProposal(j))}>Analyze sample document</button>
      {proposal&&<div className="space-y-2"><p className="text-sm font-semibold">{proposal.result.matched?"Demo job identifiers matched":"No verified match"} · Review only ({proposal.mode})</p>{proposal.result.fields.map(f=><div key={f.field} className="rounded-lg border p-3 text-sm flex flex-wrap gap-2"><span className="flex-1 font-medium">{f.field}</span><span className="text-slate-500">{f.current??"Empty"} →</span><span>{f.proposed??"Not found"}</span><span className={f.verified?"text-green-700":"text-amber-800"}>{f.verified?"Fixture verified":"Check evidence"}</span></div>)}</div>}
     </div>
    </div>
    <div className="space-y-4">
     <div className={box}><h2 className="font-semibold text-lg flex items-center gap-2"><Clock size={20}/> Reminders</h2>{data.reminders.length?data.reminders.map(r=><p key={r.id} className="text-sm rounded-lg bg-amber-50 p-3">{r.priority} · {r.title}</p>):<p className="text-sm text-slate-500">No reminders currently due.</p>}</div>
     <div className={box}>
      <h2 className="font-semibold text-lg flex items-center gap-2"><Mail size={20}/> Suggested reply</h2>
      <label className="block text-sm">Demo email<select className="block border rounded-lg p-2 w-full mt-1" value={replyId} disabled={busy} onChange={e=>{setReplyId(e.target.value);setDraft(null);}}>{data.fixtures.map(f=><option value={f.id} key={f.id}>{f.subject}</option>)}</select></label>
      <button className={primary} disabled={busy} onClick={()=>act({action:"reply",id:replyId},j=>setDraft(j))}>Generate draft</button>
      {draft&&<><p className="text-xs text-slate-500">Reviewable draft · {draft.mode}</p><textarea value={draft.result.text} onChange={e=>setDraft(v=>({...v,result:{text:e.target.value}}))} maxLength={2500} rows={6} className="block w-full border rounded-lg p-3 text-sm"/><p className="text-xs text-slate-500">Not connected to send or compose. Edits here are not transmitted.</p></>}
     </div>
     <div className={box}>
      <h2 className="font-semibold text-lg flex items-center gap-2"><MessageSquare size={20}/> Ask your PA</h2>
      <p className="text-xs text-slate-500">Fixed sample questions only. Free-text chat is intentionally blocked for privacy.</p>
      {data.questions.map(id=><button key={id} disabled={busy} className={btn+" block w-full text-left"} onClick={()=>act({action:"chat",id},j=>setAnswer(j))}>{label[id]}</button>)}
      {answer&&<p className="rounded-lg bg-blue-50 p-3 text-sm whitespace-pre-wrap">{answer.result.text}</p>}
     </div>
     <div className={box}>
      <h2 className="font-semibold text-lg">My preferences</h2>
      <label className="block text-sm">Writing tone<select value={tone} disabled={busy} onChange={e=>setTone(e.target.value)} className="block border rounded-lg p-2 w-full mt-1">{["professional","concise","friendly"].map(t=><option key={t}>{t}</option>)}</select></label>
      <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={notify} disabled={busy} onChange={e=>setNotify(e.target.checked)}/>Show due reminders</label>
      <button className={btn} disabled={busy} onClick={()=>act({action:"profile",tone,reminders:notify})}>Save preferences</button>
     </div>
    </div>
   </div>
  </>}
 </section>;
}
