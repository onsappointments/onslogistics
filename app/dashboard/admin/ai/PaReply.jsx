"use client";
import {useEffect,useRef,useState} from "react";
import {Sparkles} from "lucide-react";
export default function PaReply({id,message,onInsert,disabled}){
 const [draft,setDraft]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const pending=useRef(null);
 useEffect(()=>()=>pending.current?.abort(),[]);
 async function generate(){
  if(pending.current||disabled)return;
  const c=new AbortController();pending.current=c;setBusy(true);setError("");setDraft(null);
  try{
   const r=await fetch("/api/admin/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"outlook-reply",id}),signal:c.signal});
   const j=await r.json();if(!r.ok)throw Error(j.error||"Assistant unavailable.");
   if(!c.signal.aborted)setDraft(j);
  }catch(e){if(!c.signal.aborted)setError(e.message);}
  finally{if(pending.current===c){pending.current=null;if(!c.signal.aborted)setBusy(false);}}
 }
 return <div className="border rounded-lg bg-blue-50 p-3 space-y-2">
  <button type="button" disabled={busy||disabled} className="text-sm text-blue-800 font-semibold disabled:opacity-50" onClick={generate}><Sparkles size={16} className="inline mr-1"/>{busy?"Preparing demo reply…":"Suggest demo reply"}</button>
  {error&&<p role="alert" className="text-xs text-red-800">{error}</p>}
  {draft&&<><p className="text-xs text-slate-600">Synthetic suggestion · {draft.mode}</p><p className="text-sm whitespace-pre-wrap">{draft.result.text}</p><button type="button" disabled={disabled||Boolean(message.trim())} className="border bg-white rounded px-3 py-1 text-xs disabled:opacity-50" onClick={()=>{if(!message.trim()){onInsert(draft.result.text);setDraft(null);}}}>Insert into empty draft</button>{message.trim()&&<p className="text-xs text-slate-600">Your existing draft is protected. Clear it only if you want to insert this suggestion.</p>}</>}
 </div>;
}
