"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Conversation from "./Conversation";
import OutlookPanel from "./OutlookPanel";
import RequestQuoteForm from "@/Components/RequestQuoteForm";
import { MessageSquare, RefreshCw, FileText, Instagram, Facebook, Mail } from "lucide-react";

const branchLabel = { LDH:"Ludhiana / Main", DEL:"Delhi NCR" };
const statusLabel = { new:"New", claimed:"Claimed", converting:"Conversion pending", converted:"Quoted", dismissed:"Dismissed" };
export default function SocialInbox() {
  const [filters,setFilters]=useState({branch:"",platform:"",status:""});
  const [page,setPage]=useState(1);
  const [data,setData]=useState(null);
  const [selectedId,setSelectedId]=useState(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [converting,setConverting]=useState(null);
  const [syncOpen,setSyncOpen]=useState(false);
  const [outlookOpen,setOutlookOpen]=useState(false);
  const [syncBranch,setSyncBranch]=useState("LDH");
  const [syncPlatform,setSyncPlatform]=useState("instagram");
  const [testText,setTestText]=useState("");
  const formRef=useRef(null);
  const load=useCallback(async(signal)=>{
    setLoading(true);
    try{
      const res=await fetch("/api/admin/social?"+new URLSearchParams({...filters,page:String(page)}),{cache:"no-store",signal});
      const value=await res.json();
      if(!res.ok) throw new Error(value.error||"Unable to load enquiries");
      if(!signal?.aborted){setData(value);setError("");}
    }catch(e){if(!signal?.aborted){setError(e.message);setData(null);}}
    finally{if(!signal?.aborted)setLoading(false);}
  },[filters,page]);
  useEffect(()=>{const c=new AbortController();load(c.signal);return()=>c.abort();},[load]);
  useEffect(()=>{if(converting)return;const t=setInterval(()=>load(),30000);return()=>clearInterval(t);},[load,converting]);
  const row=data?.rows?.find(r=>r._id===selectedId)||data?.rows?.[0];
  const filter=(k,v)=>{setFilters(x=>({...x,[k]:v}));setPage(1);setSelectedId(null);};
  async function act(action){
    if(!row)return;
    setBusy(true);setError("");setNotice("");
    try{
      const res=await fetch("/api/admin/social",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row._id,action})});
      const result=await res.json();if(!res.ok)throw new Error(result.error);
      await load();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function sync(){
    setBusy(true);setNotice("");setError("");
    try{
      const res=await fetch("/api/admin/social/sync",{method:"POST"});const r=await res.json();if(!res.ok)throw new Error(r.error);
      const n=r.results.reduce((sum,x)=>sum+x.imported,0);
      setNotice("Imported "+n+" new comments. "+(r.results.some(x=>x.failed||x.truncated)?"Some results were limited or unavailable; historic posts may require backfill.":"Recent Upload-Post Facebook posts checked."));
      await load();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function syncMessages(){
    setBusy(true);setNotice("");setError("");
    try{
      const res=await fetch("/api/admin/social/sync-messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({branch:syncBranch,platform:syncPlatform,testText:data?.dmSyncPreview?testText:undefined})});
      const r=await res.json();if(!res.ok)throw new Error(r.error||"Message sync failed");
      const n=r.results.reduce((sum,x)=>sum+x.imported,0);
      const d=r.results.reduce((sum,x)=>sum+x.duplicates,0);
      const partial=r.results.some(x=>x.failed||x.truncated);
      setNotice("Imported "+n+" new messages; "+d+" already imported. "+(partial?"Some results were incomplete. No ambiguous preview match was imported.":r.preview&&!n&&!d?"No unique exact test message found in recent conversations. Check the text and account.":"Recent DM conversations checked."));
      setSyncOpen(false);setTestText("");
      await load();
      setFilters({branch:syncBranch,platform:syncPlatform,status:""});setPage(1);setSelectedId(null);
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function createQuote(){
    setError("");setBusy(true);
    try{
      const r=await formRef.current?.handleSubmit((type,title,message)=>{if(type!=="success")setError(message||title);});
      if(r?.quoteId){setConverting(null);setNotice("Quotation created. Open it from the enquiry or Internal Quotes.");await load();}
    }finally{setBusy(false);}
  }
  const own=row && (!row.ownerId || row.ownerId===data.actorId);
  const mayConvert=row && data.canConvert && own && ["new","claimed","converting"].includes(row.status);
  return <main className="max-w-7xl mx-auto space-y-5 text-slate-900">
    <header className="flex flex-wrap justify-between items-start gap-4">
      <div><h1 className="text-3xl font-semibold tracking-tight flex gap-3 items-center"><MessageSquare className="text-blue-600"/>Social enquiries</h1><p className="text-slate-500 mt-2">Facebook, Instagram and Outlook · review, reply and convert enquiries to quotations.</p></div>
      <div className="flex gap-2"><button disabled={busy} onClick={()=>load()} className="flex gap-2 items-center border border-slate-300 bg-white rounded-lg px-4 py-2 text-sm"><RefreshCw size={16}/>Refresh inbox</button>
      {data?.outlookMailboxes?.length>0 && <button disabled={busy||!!converting} onClick={()=>setOutlookOpen(v=>!v)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">Outlook</button>}
      {data?.canSync && <button disabled={busy||!!converting} onClick={()=>{setSyncBranch(filters.branch||"LDH");setSyncPlatform(["instagram","facebook"].includes(filters.platform)?filters.platform:"instagram");setSyncOpen(v=>!v);}} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">Sync Messages</button>}
      {data?.canSync && <button disabled={busy} onClick={sync} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">Sync Facebook comments</button>}</div>
    </header>
    {error && <p role="alert" className="bg-red-50 text-red-800 border border-red-200 p-3 rounded-lg">{error}</p>}
    {notice && <p role="status" className="bg-green-50 text-green-800 border border-green-200 p-3 rounded-lg">{notice}</p>}
    {outlookOpen&&data?.outlookMailboxes?.length>0&&!converting&&<OutlookPanel mailboxes={data.outlookMailboxes} canSync={data.canSync} canSend={data.outlookCanSend} mock={data.outlookMock} onClose={()=>setOutlookOpen(false)} onImported={async branch=>{setFilters({branch,platform:"outlook",status:""});setPage(1);setSelectedId(null);}}/>}
    {syncOpen&&data?.canSync&&!converting&&<section className="bg-white border rounded-xl p-4 space-y-3">
      <h2 className="font-semibold">Sync private messages</h2>
      <div className="flex flex-wrap gap-3"><label className="text-sm">Branch <select disabled={busy} value={syncBranch} onChange={e=>setSyncBranch(e.target.value)} className="ml-2 border rounded-md p-2">{data.branches.map(b=><option key={b} value={b}>{branchLabel[b]}</option>)}</select></label>
      <label className="text-sm">Channel <select disabled={busy} value={syncPlatform} onChange={e=>setSyncPlatform(e.target.value)} className="ml-2 border rounded-md p-2"><option value="instagram">Instagram</option><option value="facebook">Facebook Messenger</option></select></label></div>
      {data.dmSyncPreview?<label className="block text-sm">Exact text of your own test DM (sent in the last 24 hours)
      <input type="text" maxLength={1000} value={testText} disabled={busy} onChange={e=>setTestText(e.target.value)} className="block w-full mt-1 border rounded-md p-2" placeholder="Enter the message exactly as sent"/></label>:<p className="text-sm text-slate-600">Imports recent incoming messages from the selected account, not outgoing messages.</p>}
      <div className="flex gap-2"><button disabled={busy||(data.dmSyncPreview&&!testText.trim())} onClick={syncMessages} className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50">{busy?"Syncing…":"Import messages"}</button><button disabled={busy} onClick={()=>{setSyncOpen(false);setTestText("");}} className="border px-4 py-2 rounded-lg">Cancel</button></div>
    </section>}
    {converting ? <section className="space-y-4">
      <div className="bg-white border rounded-xl p-5"><button type="button" onClick={()=>setConverting(null)} disabled={busy} className="text-blue-700 text-sm">← Back to inbox</button><h2 className="text-xl font-semibold mt-3">Create system quotation</h2><p className="text-sm text-slate-600 mt-2">Complete the required customer and shipment fields. No customer message is sent automatically.</p><p className="whitespace-pre-wrap break-words text-sm bg-slate-50 rounded-lg p-3 mt-3">{converting.platform==="outlook"&&<strong className="block mb-2">{converting.subject}</strong>}{converting.content || "Attachment-only enquiry; obtain details separately."}</p></div>
      <RequestQuoteForm key={converting._id} ref={formRef} adminMode socialEnquiryId={converting._id}/>
      <button disabled={busy} onClick={createQuote} className="bg-blue-600 text-white rounded-lg px-6 py-3 disabled:opacity-50">{busy?"Creating…":"Create quotation"}</button>
    </section> : data && <>
      <section className="flex flex-wrap gap-3 bg-white rounded-xl border p-4 items-center">
        <label className="text-sm">Branch <select value={filters.branch} onChange={e=>filter("branch",e.target.value)} className="ml-2 border rounded-md p-2"><option value="">All permitted</option>{data.branches.map(b=><option key={b} value={b}>{branchLabel[b]}</option>)}</select></label>
        <label className="text-sm">Channel <select value={filters.platform} onChange={e=>filter("platform",e.target.value)} className="ml-2 border rounded-md p-2"><option value="">All</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option>{data.outlookMailboxes?.length>0&&<option value="outlook">Outlook email</option>}</select></label>
        <label className="text-sm">Status <select value={filters.status} onChange={e=>filter("status",e.target.value)} className="ml-2 border rounded-md p-2"><option value="">All</option>{Object.entries(statusLabel).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <span className="ml-auto text-sm text-slate-500">{data.count} enquiries</span>
      </section>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(270px,0.85fr)_minmax(0,1.3fr)] gap-4">
        <section className="bg-white border rounded-xl overflow-hidden">
          {data.rows.length===0 && <p className="p-8 text-slate-500 text-center">No enquiries match these filters.</p>}
          {data.rows.map(r=><button key={r._id} onClick={()=>setSelectedId(r._id)} className={"text-left block w-full border-b px-5 py-4 hover:bg-slate-50 "+(row?._id===r._id?"bg-blue-50 border-l-4 border-l-blue-600":"")}>
            <div className="flex items-center gap-2 text-xs text-slate-600">{r.platform==="outlook"?<Mail size={15}/>:r.platform==="instagram"?<Instagram size={15}/>:<Facebook size={15}/>} {branchLabel[r.branch]} · {r.kind}<span className="ml-auto font-medium text-blue-700">{statusLabel[r.status]}</span></div>
            <p className="font-semibold mt-2 truncate">{r.senderName||"Social media customer"}</p>{r.platform==="outlook"&&<p className="truncate text-sm font-medium mt-1">{r.subject}</p>}<p className="truncate text-sm text-slate-600 mt-1">{r.content||"Attachment received"}</p><p className="text-xs text-slate-400 mt-2">{new Date(r.occurredAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p>
          </button>)}
          <div className="flex justify-between p-3 text-sm"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)} className="text-blue-700 disabled:text-slate-400">Previous</button><span>Page {page}</span><button disabled={page*30>=data.count} onClick={()=>setPage(p=>p+1)} className="text-blue-700 disabled:text-slate-400">Next</button></div>
        </section>
        <section className="bg-white border rounded-xl p-6 min-h-80">
          {row ? <>
            <div className="flex items-center justify-between gap-3"><span className="text-xs uppercase font-medium text-slate-500">{row.platform} · {row.kind} · {branchLabel[row.branch]}</span><span className="text-sm bg-blue-50 text-blue-800 px-3 py-1 rounded-full">{statusLabel[row.status]}</span></div>
            <h2 className="text-2xl font-semibold mt-4">{row.senderName||"Social media customer"}</h2>{row.platform==="outlook"&&<div className="mt-2 text-sm break-words"><p className="font-medium">{row.subject}</p><p className="text-slate-500 break-all">From: {row.senderId}</p><p className="text-slate-500">Mailbox: {row.accountId}</p></div>}<p className="text-sm text-slate-500 mt-2">Assigned to: {row.ownerName||"Unassigned"}</p>
            <Conversation key={row._id} row={row} refreshInbox={load}/>
            {row.postId && <p className="text-xs text-slate-400 break-all my-3">Post ID: {row.postId}</p>}
            <div className="flex flex-wrap gap-2 mt-6">
              {mayConvert && <button disabled={busy} onClick={()=>{setError("");setConverting(row);}} className="rounded-lg bg-blue-600 text-white px-4 py-2 flex gap-2 items-center"><FileText size={17}/>Create quotation</button>}
              {row.status==="new"&&!row.ownerId&&<button disabled={busy} onClick={()=>act("claim")} className="border rounded-lg px-4 py-2">Claim enquiry</button>}
              {own&&["new","claimed"].includes(row.status)&&<button disabled={busy} onClick={()=>act("dismiss")} className="border rounded-lg px-4 py-2">Dismiss</button>}
              {own&&row.status==="dismissed"&&<button disabled={busy} onClick={()=>act("reopen")} className="border rounded-lg px-4 py-2">Reopen</button>}
              {row.status==="converted" && <span className="text-sm font-medium text-green-700">{row.quoteNo||"Quotation created"}</span>}
              {row.canOpenQuote&&<Link href={"/dashboard/admin/quotes/"+row.quoteId} className="text-blue-700 underline inline-flex items-center">Open quotation</Link>}
            </div>
          </>:<p className="text-slate-500">Select an enquiry to review it.</p>}
        </section>
      </div>
    </>}
    {loading&&!data&&!error&&<p className="text-slate-500">Loading enquiries…</p>}
  </main>;
}
