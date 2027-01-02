"use client";
import {useEffect,useState} from "react";
import {Expand,Minimize2,FileText,ImageOff,RefreshCw} from "lucide-react";
import {linkText} from "@/lib/mailLinkText.mjs";
export function PlainMail({content}){
 return <div className="text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800">{linkText(content||"").map((p,i)=>p.url?<a key={i} href={p.url} title={p.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline break-all">{p.text}</a>:<span key={i}>{p.text}</span>)}</div>;
}
const documentFor=html=>'<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data:; font-src \'none\'; connect-src \'none\'; object-src \'none\'; frame-src \'none\'; form-action \'none\'; base-uri \'none\'"><style>:root{color-scheme:light}html{background:#fff}body{margin:0;padding:12px;color:#202124;font:14px/1.55 Arial,Helvetica,sans-serif;overflow-wrap:anywhere}a{color:#1767c0;text-decoration:underline}p{margin:0 0 12px}table{max-width:100%}img{max-width:100%;height:auto}pre{white-space:pre-wrap}.ons-plain{white-space:pre-wrap;overflow-wrap:anywhere}.ons-image-placeholder{display:inline-block;font-size:12px;background:#f3f4f6;color:#64748b;border:1px dashed #cbd5e1;padding:5px 8px;border-radius:4px}blockquote{margin:12px 0;padding-left:12px;border-left:3px solid #cbd5e1}</style></head><body>'+html+'</body></html>';
export default function MailReader({id,content,truncated}){
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(""),[plain,setPlain]=useState(false),[expanded,setExpanded]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const c=new AbortController();setLoading(true);setError("");setData(null);
  fetch("/api/admin/social/outlook/body?"+new URLSearchParams({id}),{cache:"no-store",signal:c.signal}).then(async r=>{
   const d=await r.json();if(!r.ok)throw Error(d.error||"Formatted email unavailable");if(!c.signal.aborted)setData(d);
  }).catch(e=>{if(!c.signal.aborted)setError(e.message);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
  return()=>c.abort();
 },[id,retry]);
 return <section className="border border-slate-200 rounded-lg bg-white overflow-hidden mt-2">
  <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b bg-slate-50">
   <span className="text-xs font-medium text-slate-600 flex-1">{plain||!data?"Email text":"Formatted email"}</span>
   {data&&<button type="button" onClick={()=>setPlain(v=>!v)} className="flex items-center gap-1 text-xs text-blue-700 border rounded px-2 py-1.5" aria-pressed={plain}><FileText size={13}/>{plain?"Formatted view":"Plain text"}</button>}
   {!plain&&data&&<button type="button" onClick={()=>setExpanded(v=>!v)} className="flex items-center gap-1 text-xs text-blue-700 border rounded px-2 py-1.5" aria-expanded={expanded}>{expanded?<Minimize2 size={13}/>:<Expand size={13}/>} {expanded?"Compact":"Expand"}</button>}
   {error&&<button type="button" onClick={()=>setRetry(v=>v+1)} className="text-blue-700 text-xs flex items-center gap-1"><RefreshCw size={13}/>Retry</button>}
  </div>
  {loading&&<p className="text-xs text-slate-500 px-3 pt-2">Loading original email…</p>}
  {error&&<p className="text-xs text-amber-800 bg-amber-50 px-3 py-2" role="status">{error}</p>}
  {data&&!plain&&data.blockedImages>0&&<p className="flex gap-1 items-center bg-amber-50 text-amber-900 text-xs px-3 py-2"><ImageOff size={14}/>{data.blockedImages} external or unsupported image(s) hidden for privacy.</p>}
  {data?.limited&&<p className="text-xs text-amber-800 px-3 py-2">This message exceeds the safe display limit. Open the original in Outlook if needed.</p>}
  {data&&!plain?<iframe title="Formatted email body" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={documentFor(data.html)} className="w-full block border-0 bg-white" style={{height:expanded?"min(72vh,800px)":"min(46vh,480px)",minHeight:200}}/>:<div className={"p-3 "+(expanded?"max-h-[72vh]":"max-h-96")+" overflow-y-auto"}><PlainMail content={content||"No text preview available."}/>{truncated&&<p className="text-xs text-slate-500 mt-2">The saved text is a preview; the original email may contain more.</p>}</div>}
 </section>;
}
