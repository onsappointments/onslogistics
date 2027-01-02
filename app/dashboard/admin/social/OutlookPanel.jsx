"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {Mail,PanelRightClose,RefreshCw,ChevronUp,ChevronDown,GripVertical} from "lucide-react";
import {useSession} from "next-auth/react";
import {FilePicker,SentAttachments,encodeFiles} from "./MailAttachments";
import {PlainMail} from "./MailReader";
import Conversation from "./Conversation";
import MailboxAccess from "./MailboxAccess";
import MailHistory from "./MailHistory";
import MailStorage from "./MailStorage";
const endpoint="/api/admin/social/outlook",button="border rounded-lg px-3 py-2 text-sm disabled:opacity-50",primary=button+" bg-blue-600 text-white";
export default function OutlookPanel(){
 const {data:session}=useSession();
 const [open,setOpen]=useState(false),[config,setConfig]=useState(null),[address,setAddress]=useState(""),[tab,setTab]=useState("inbox"),[rows,setRows]=useState(null),[id,setId]=useState(""),[status,setStatus]=useState(""),[page,setPage]=useState(1),[recipient,setRecipient]=useState(""),[subject,setSubject]=useState(""),[message,setMessage]=useState(""),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[error,setError]=useState("");
 const [historicalId,setHistoricalId]=useState("");
 const [files,setFiles]=useState([]),[controls,setControls]=useState(true),[width,setWidth]=useState(400);
 const drag=useRef(null);
 const clampWidth=n=>Math.round(Math.max(320,Math.min(n,window.innerWidth-300,window.innerWidth*0.76)));
 function resizeStart(e){if(e.button!==0)return;drag.current={x:e.clientX,width};e.currentTarget.setPointerCapture(e.pointerId);}
 function resizeMove(e){if(drag.current)setWidth(clampWidth(drag.current.width+drag.current.x-e.clientX));}
 function resizeEnd(){drag.current=null;}
 useEffect(()=>{const fit=()=>setWidth(v=>clampWidth(v));window.addEventListener("resize",fit);return()=>window.removeEventListener("resize",fit);},[]);
 const lock=useRef(false);
 const userId=session?.user?.id;
 const loadConfig=useCallback(async(signal)=>{const r=await fetch(endpoint,{cache:"no-store",signal});const d=await r.json();if(!r.ok)throw Error(d.error);if(!signal?.aborted){setConfig(d);setAddress(v=>d.mailboxes.some(m=>m.address===v)?v:d.mailboxes[0]?.address||"");}return d;},[]);
 useEffect(()=>{setConfig(null);setRows(null);setId("");setHistoricalId("");setAddress("");setRecipient("");setSubject("");setMessage("");setFiles([]);setConfirm(false);setError("");setNotice("");},[userId]);
 useEffect(()=>{if(!open||!userId)return;const c=new AbortController();loadConfig(c.signal).catch(e=>{if(!c.signal.aborted){setConfig(null);setRows(null);setError(e.message);}});return()=>c.abort();},[userId,open,loadConfig]);
 const loadInbox=useCallback(async(signal)=>{if(!address)return;const r=await fetch("/api/admin/social?"+new URLSearchParams({platform:"outlook",mailbox:address,...(historicalId?{id:historicalId}:{status,page:String(page)})}),{cache:"no-store",signal});const d=await r.json();if(!r.ok)throw Error(d.error);if(!signal?.aborted)setRows(d);},[address,status,page,historicalId]);
 useEffect(()=>{if(!open||!address||tab!=="inbox")return;const c=new AbortController();const refresh=()=>loadInbox(c.signal).catch(e=>{if(!c.signal.aborted){setRows(null);setError(e.message);}});refresh();const timer=setInterval(refresh,30000);return()=>{c.abort();clearInterval(timer);};},[open,address,tab,loadInbox]);
 const active=config?.mailboxes.find(m=>m.address===address),row=rows?.rows?.find(r=>r._id===id&&r.accountId===address);
 const own=row&&(!row.ownerId||row.ownerId===rows.actorId),send=!!(active?.send&&config?.canSend);
 async function act(action){
  if(lock.current||!active)return;if(action==="compose"&&(!confirm||!send))return;
  lock.current=true;setBusy(true);setError("");setNotice("");setConfirm(false);
  try{
   const isEnquiry=["claim","dismiss","reopen"].includes(action);
   const r=await fetch(isEnquiry?"/api/admin/social":endpoint,{method:isEnquiry?"PATCH":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(isEnquiry?{action,id}:{action,mailbox:address,...(action==="compose"?{recipient,subject,message,confirm:true,attachments:await encodeFiles(files)}:{})})});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Send unconfirmed. Check Outlook before retrying.");
   if(action==="sync"){setNotice("Imported "+d.imported+" emails; "+d.duplicates+" already imported."+(d.truncated?" Latest 30 checked.":""));await loadInbox();}
   else if(action==="compose"){setNotice(d.mock?"Simulated send recorded.":"Microsoft accepted the email; delivery is not confirmed.");setRecipient("");setSubject("");setMessage("");setFiles([]);await loadConfig();}
   else await loadInbox();
  }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}
 }
 if(!userId)return null;
 return <aside aria-label="Outlook email workspace" style={open?{"--outlook-width":width+"px"}:undefined} className={open?"fixed inset-y-0 right-0 z-40 w-[min(100vw,440px)] xl:relative xl:w-[var(--outlook-width)] xl:shrink-0 bg-white border-l shadow-lg flex flex-col":"shrink-0 bg-white border-l flex flex-col items-center w-12"}>
  {open&&<div role="separator" aria-label="Resize Outlook panel" aria-orientation="vertical" aria-valuemin={320} aria-valuenow={width} tabIndex={0} onPointerDown={resizeStart} onPointerMove={resizeMove} onPointerUp={resizeEnd} onPointerCancel={resizeEnd} onLostPointerCapture={resizeEnd} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();setWidth(v=>clampWidth(v+(e.key==="ArrowLeft"?40:-40)));}}} className="hidden xl:flex absolute left-0 top-0 bottom-0 w-2 -translate-x-1/2 z-50 cursor-col-resize touch-none items-center justify-center hover:bg-blue-200 focus:bg-blue-200" title="Drag to resize"><GripVertical size={14} className="shrink-0 text-slate-500"/></div>}
  <div className="flex items-center justify-between p-2 border-b"><button className="p-2 hover:bg-blue-50 rounded text-blue-700" aria-expanded={open} aria-label={open?"Collapse Outlook":"Open Outlook"} title={open?"Collapse Outlook":"Open Outlook"} disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?<PanelRightClose size={20}/>:<Mail size={21}/>}</button>{open&&<><h2 className="font-semibold flex-1 ml-2">Outlook</h2><button type="button" className="rounded p-2 hover:bg-blue-50" aria-label={controls?"Collapse mailbox controls":"Expand mailbox controls"} aria-expanded={controls} title={controls?"Collapse controls":"Expand controls"} onClick={()=>setControls(v=>!v)}>{controls?<ChevronUp size={19}/>:<ChevronDown size={19}/>}</button></>}</div>
  {open&&<div className="overflow-y-auto flex-1 p-3 space-y-3">
   {error&&<p role="alert" className="text-sm text-red-800 bg-red-50 rounded p-2">{error}</p>}
   {notice&&<p role="status" className="text-sm text-green-800 bg-green-50 rounded p-2">{notice}</p>}
   {!config?<p className="text-sm text-slate-500">{error?"Ask an administrator to assign mailbox access.":"Loading mailboxes…"}</p>:<>
    {config.mock&&<p className="text-xs bg-amber-50 text-amber-900 p-2 rounded">Preview simulation. No real mail is read or sent.</p>}
    {!controls&&<p className="text-xs text-slate-500 truncate">{address} · {tab}</p>}
    <div className={controls?"space-y-3":"hidden"}><label className="block text-xs text-slate-600">Mailbox<select disabled={busy} value={address} className="block w-full border rounded p-2 text-sm mt-1" onChange={e=>{setRows(null);setHistoricalId("");setAddress(e.target.value);setPage(1);setId("");setConfirm(false);setRecipient("");setSubject("");setMessage("");setFiles([]);}}>{config.mailboxes.map(m=><option key={m.address}>{m.address}</option>)}</select></label>
    <nav className="flex flex-wrap gap-1">{[["inbox","Inbox"],["history","History"],["compose","Compose"],["sent","Sent"],...(config.isSuper?[["storage","Storage"]]:[]),...(config.mailboxes.some(m=>m.manage)?[["access","Access"]]:[])].map(([k,label])=><button key={k} disabled={busy} className={button+(tab===k?" bg-blue-600 text-white":"")} onClick={()=>{if(k==="inbox"&&(tab!==k||historicalId)){setHistoricalId("");setId("");setRows(null);}setTab(k);setConfirm(false);setError("");setNotice("");if(k==="sent"||k==="access")loadConfig().catch(e=>setError(e.message));}}>{label}</button>)}</nav>
    {tab==="inbox"&&<><div className="flex gap-2"><button className={primary} disabled={busy||!active} onClick={()=>act("sync")}><RefreshCw className="inline mr-1" size={14}/> Sync inbox</button><button className={button} onClick={()=>loadInbox().catch(e=>setError(e.message))}>Refresh</button></div>
     <select aria-label="Enquiry status" className="border rounded p-2 text-sm w-full" value={status} onChange={e=>{setRows(null);setHistoricalId("");setStatus(e.target.value);setPage(1);setId("");}}>{[["","All statuses"],["new","New"],["claimed","Claimed"],["converted","Quoted"],["dismissed","Dismissed"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></>}
    </div>
    {tab==="inbox"&&<>
     {row?<section className="space-y-2"><button className="text-blue-700 text-sm" onClick={()=>{setId("");if(historicalId){setHistoricalId("");setRows(null);}}}>← Inbox list</button><h3 className="font-semibold break-words">{row.subject}</h3><p className="text-xs break-all">{row.senderName} · {row.senderId}</p><p className="text-xs text-slate-500">{row.status} {row.retentionCompactedAt?"· Cached preview":""} {row.ownerName?"· "+row.ownerName:""}</p><div className="flex flex-wrap gap-2">{row.status==="new"&&<button disabled={busy} className={primary} onClick={()=>act("claim")}>Claim</button>}{own&&["new","claimed"].includes(row.status)&&<button disabled={busy} className={button} onClick={()=>act("dismiss")}>Dismiss</button>}{own&&row.status==="dismissed"&&<button disabled={busy} className={button} onClick={()=>act("reopen")}>Reopen</button>}{own&&rows.canConvert&&["new","claimed","converting"].includes(row.status)&&<Link className={primary} href={"/dashboard/admin/social/mail-quote/"+row._id}>Create quotation</Link>}{row.canOpenQuote&&<Link className={button} href={"/dashboard/admin/quotes/"+row.quoteId}>Open quotation</Link>}</div><Conversation key={row._id} row={row} refreshInbox={()=>loadInbox().catch(e=>setError(e.message))}/></section>:<>
      <div className="space-y-1">{rows?.rows?.filter(r=>r.accountId===address).map(r=><button key={r._id} onClick={()=>setId(r._id)} className="block w-full text-left border rounded p-3 hover:bg-blue-50"><div className="flex justify-between gap-2 text-xs"><span className="truncate">{r.senderName}</span><span className="text-blue-700">{r.status}</span></div><p className="font-medium text-sm truncate">{r.subject}</p><p className="text-xs text-slate-500 truncate">{r.content}{r.retentionCompactedAt?" · Cached preview":""}</p><p className="text-xs text-slate-400">{new Date(r.occurredAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p></button>)}{rows&&!rows.rows.length&&<p className="text-sm text-slate-500">{historicalId?"Selected email unavailable. Return to Inbox or History.":"No imported emails."}</p>}</div>{!historicalId&&<div className="flex justify-between text-xs"><button disabled={page===1} onClick={()=>{setRows(null);setPage(p=>p-1);}} className="disabled:opacity-40">Previous</button><span>Page {page}</span><button disabled={!rows||rows.count<=page*30} onClick={()=>{setRows(null);setPage(p=>p+1);}} className="disabled:opacity-40">Next</button></div>}
     </>}</>}
    {tab==="compose"&&<form className="space-y-3" onSubmit={e=>{e.preventDefault();act("compose");}}>{!send&&<p className="text-sm text-slate-500">Sending is disabled or not assigned.</p>}<label className="block text-sm">To<input required type="email" maxLength={254} value={recipient} disabled={busy||!send} onChange={e=>{setRecipient(e.target.value);setConfirm(false);}} className="w-full border rounded p-2"/></label><label className="block text-sm">Subject<input required maxLength={300} value={subject} disabled={busy||!send} onChange={e=>{setSubject(e.target.value);setConfirm(false);}} className="w-full border rounded p-2"/></label><label className="block text-sm">Message<textarea required rows={8} maxLength={10000} value={message} disabled={busy||!send} onChange={e=>{setMessage(e.target.value);setConfirm(false);}} className="w-full border rounded p-2"/></label><FilePicker files={files} disabled={busy||!send} onChange={v=>{setFiles(v);setConfirm(false);}}/><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirm} disabled={busy||!send} onChange={e=>setConfirm(e.target.checked)}/> Confirm sending from {address}</label><button type="submit" className={primary} disabled={busy||!send||!confirm}>{config.mock?"Simulate email":"Send email"}</button></form>}
    {tab==="sent"&&<><p className="text-xs text-slate-500">Recent emails composed through ERP; replies are in their conversations.</p>{config.sent.filter(m=>m.accountId===address).map(m=><details key={m._id} className="border rounded p-2"><summary className="font-medium text-sm break-words">{m.subject} · {m.mock?"Simulated":m.state}</summary><p className="text-xs break-all">To: {m.recipient}</p><PlainMail content={m.content}/><SentAttachments files={m.attachments}/></details>)}</>}
    {tab==="history"&&<MailHistory key={address} mailbox={address} onOpen={mailId=>{setRows(null);setHistoricalId(mailId);setId(mailId);setTab("inbox");}}/>}
    {tab==="storage"&&config.isSuper&&<MailStorage/>}
    {tab==="access"&&<MailboxAccess/>}
   </>}
  </div>}
 </aside>;
}


