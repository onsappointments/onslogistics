"use client";
import PaReply from "../ai/PaReply";
import MailReader,{PlainMail} from "./MailReader";
import {FilePicker,IncomingAttachments,SentAttachments,encodeFiles} from "./MailAttachments";
import {useEffect,useRef,useState,useCallback} from "react";
export default function Conversation({row,refreshInbox}){
  const [thread,setThread]=useState(null);
  const [expandedMessages,setExpandedMessages]=useState({});
  const [message,setMessage]=useState("");
  const [files,setFiles]=useState([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const sending=useRef(false);
  const mounted=useRef(true);
  const load=useCallback(async(signal)=>{
    try{
      const res=await fetch("/api/admin/social/conversation?"+new URLSearchParams({id:row._id}),{cache:"no-store",signal});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error);
      if(mounted.current&&!signal?.aborted)setThread(data);
    }catch(e){if(mounted.current&&!signal?.aborted){setThread(null);setError(e.message||"Unable to load conversation");}}
  },[row._id]);
  useEffect(()=>{
    mounted.current=true;
    const c=new AbortController();
    load(c.signal);
    const t=setInterval(()=>{if(!sending.current)load(c.signal);},15000);
    return()=>{mounted.current=false;c.abort();clearInterval(t);};
  },[load,row.status,row.ownerId]);
  const mode=thread?.modes?.[0];
  const mail=row.platform==="outlook",max=mail?10000:1000;
  async function send(){
    if(sending.current||!mode||!message.trim()||!confirm)return;
    sending.current=true;setBusy(true);setConfirm(false);setError("");
    try{
      const res=await fetch("/api/admin/social/conversation",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row._id,mode,message,confirm:true,...(mail?{attachments:await encodeFiles(row.senderId===thread.recipient?files:[])}:{})})});
      const data=await res.json();
      if(!res.ok||data.state!=="sent")throw new Error(data.error||(data.state==="rejected"?"Provider rejected this reply. Check account permissions and the messaging window.":"Send is not confirmed. Check the original inbox; do not retry."));
      if(mounted.current){setMessage("");setFiles([]);}
    }catch(e){if(mounted.current)setError(e.message||"Send outcome not confirmed.");}
    finally{sending.current=false;if(mounted.current){setBusy(false);await load();}refreshInbox();}
  }
  return <section className="mt-5 space-y-3">
    <div className="flex justify-between items-center"><h3 className="font-semibold">Conversation</h3><button type="button" disabled={busy} className="text-sm text-blue-700" onClick={()=>load()}>Refresh conversation</button></div>
    <p className="text-xs text-slate-500">{mail?"Imported emails and replies sent through this ERP. Native Outlook replies are not synced.":"Messages received and replies sent through this CRM. Replies made directly in social apps are not synced."}</p>
    {error&&<p role="alert" className="text-sm text-red-800 bg-red-50 p-3 rounded">{error}</p>}
    {!thread?<p className="text-sm text-slate-500">Conversation not loaded.</p>:<>
      {thread.truncated&&<p className="text-xs text-amber-800">Showing the latest 100 received and 100 outgoing entries.</p>}
      <div className={(mail?"space-y-3":"max-h-96 overflow-y-auto space-y-3")+" rounded-xl border p-2 bg-slate-50"}>
        {thread.messages.map(m=><div key={m.direction+m.id} className={(mail?"w-full":"max-w-[90%]")+" rounded-lg border p-3 "+(m.direction==="out"?"ml-auto bg-blue-50 border-blue-200":"bg-white")}>
          <p className="text-xs text-slate-600">{m.direction==="out"?(m.name||"ONS team"):(m.name||"Customer")} · {new Date(m.at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p>
          {m.subject&&<p className="text-sm font-medium break-words">{m.subject}</p>}{mail&&m.sender&&m.direction==="in"&&<p className="text-xs break-all text-slate-500">{m.sender}</p>}{mail&&m.direction==="in"?<>
          {(() => {const isOpen=expandedMessages[m.id]??m.id===row._id;return <><button type="button" aria-expanded={isOpen} className="text-xs text-blue-700 mt-1 font-medium" onClick={()=>setExpandedMessages(v=>({...v,[m.id]:!isOpen}))}>{isOpen?"Collapse email":"Read formatted email"}</button>{isOpen?<MailReader key={m.id} id={m.id} content={m.content} truncated={m.bodyTruncated}/>:<p className="text-sm text-slate-600 truncate mt-1">{m.content||"Attachment received"}</p>}</>;})()}
          </>:mail?<PlainMail content={m.content}/>:<p className="whitespace-pre-wrap break-words text-sm mt-1">{m.content||"Attachment received"}</p>}
          {!mail&&m.bodyTruncated&&<p className="text-xs text-slate-500">Body preview or truncated text.</p>}{mail&&m.direction==="in"?<IncomingAttachments id={m.id} hasAttachment={m.attachment}/>:m.attachment&&<p className="text-xs text-slate-500">See original inbox for attachment.</p>}{m.direction==="out"&&<SentAttachments files={m.attachments}/>}
          {m.direction==="out"&&<p className="mt-1 text-xs font-medium text-slate-600">{m.mock?"Simulated · ":""}{m.mode==="email"?"Email reply":m.mode==="public"?"Public reply":"Private message"} · {m.state==="sent"?"Accepted by provider":m.state==="rejected"?"Rejected":"Unconfirmed — verify before retrying"}</p>}
        </div>)}
      </div>
      {mode?<div className="space-y-2">
        {thread.mock&&<p className="bg-amber-50 text-amber-900 text-sm p-3 rounded">Preview simulation only — no customer message will be sent.</p>}
        <label className="block text-sm font-medium" htmlFor="social-reply">{mail?"Email reply to "+thread.recipient:mode==="public"?"Public comment reply (visible to everyone)":"Private message"}</label>
        {mail&&thread.mock&&row.externalId==="demo-inbound-1"&&<PaReply key={row._id} id={row._id} message={message} disabled={busy} onInsert={v=>{if(!message.trim()){setMessage(v);setConfirm(false);}}}/>}
        <textarea id="social-reply" rows={4} maxLength={max} value={message} disabled={busy} onChange={e=>{setMessage(e.target.value);setConfirm(false);}} className="w-full rounded-lg border p-3 text-sm" placeholder="Type a reply…"/>
        <div className="text-xs text-slate-500 text-right">{message.length}/{max}</div>
        {mail&&(row.senderId===thread.recipient?<FilePicker files={files} disabled={busy} onChange={v=>{setFiles(v);setConfirm(false);}}/>:<p className="text-xs text-slate-500">Sender differs from reply-to: use Outlook directly for replies with attachments.</p>)}
        {mode==="public"&&<p className="text-xs text-amber-800">Do not include customer contact details, freight rates or confidential documents in public replies.</p>}
        <label className="flex gap-2 items-start text-sm"><input type="checkbox" checked={confirm} disabled={busy||!message.trim()} onChange={e=>setConfirm(e.target.checked)}/>Confirm sending from {mail?row.accountId:row.platform+" business account"}.</label>
        <button type="button" disabled={busy||!confirm||!message.trim()} onClick={send} className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50">{busy?"Sending…":thread.mock?"Simulate reply":mail?"Send email reply":mode==="public"?"Send public reply":"Send private reply"}</button>
      </div>:<p className="text-sm text-slate-600 bg-slate-100 p-3 rounded-lg">{thread.reason}</p>}
    </>}
  </section>
}


