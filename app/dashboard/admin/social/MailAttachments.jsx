"use client";
import {useState} from "react";
import {Paperclip,Download,X} from "lucide-react";
const MAX=2*1024*1024;
const extensions=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.gif,.webp,.tif,.tiff,.bmp";
const supported=new Set(extensions.split(","));
const size=n=>n<1024?n+" B":Math.round(n/1024)+" KB";
export async function encodeFiles(files){
 return Promise.all(files.map(file=>new Promise((resolve,reject)=>{
  const reader=new FileReader();reader.onerror=()=>reject(Error("Unable to read "+file.name));reader.onload=()=>resolve({name:file.name,contentBytes:String(reader.result).split(",")[1]});reader.readAsDataURL(file);
 })));
}
export function FilePicker({files,onChange,disabled}){
 const [error,setError]=useState("");
 function add(e){
  const incoming=Array.from(e.target.files||[]),next=[...files,...incoming];e.target.value="";
  if(next.length>10||next.some(f=>!f.size||!supported.has("."+f.name.split(".").pop().toLowerCase()))||next.reduce((sum,f)=>sum+f.size,0)>MAX){setError("Select up to 10 supported documents/images, 2 MiB total.");return;}
  setError("");onChange(next);
 }
 return <div className="space-y-1 text-xs">
  <label className={"inline-flex items-center gap-2 border rounded px-3 py-2 "+(disabled?"opacity-50":"cursor-pointer hover:bg-blue-50")}><Paperclip size={15}/> Attach files<input aria-label="Attach documents or images" type="file" multiple accept={extensions} disabled={disabled} className="sr-only" onChange={add}/></label>
  <p className="text-slate-500">PDF, Office, CSV, text and image files · 2 MiB total</p>
  {error&&<p role="alert" className="text-red-700">{error}</p>}
  {files.map((f,i)=><div key={i} className="flex items-center gap-2 border rounded px-2 py-1"><Paperclip size={13}/><span className="flex-1 break-all">{f.name} · {size(f.size)}</span><button type="button" aria-label={"Remove "+f.name} disabled={disabled} onClick={()=>onChange(files.filter((_,index)=>index!==i))}><X size={15}/></button></div>)}
 </div>;
}
export function IncomingAttachments({id,hasAttachment}){
 const [open,setOpen]=useState(false),[data,setData]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(false);
 const url="/api/admin/social/outlook/attachments?"+new URLSearchParams({id});
 async function toggle(){
  if(open){setOpen(false);return;}setOpen(true);setLoading(true);setError("");setData(null);
  try{const r=await fetch(url,{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error);setData(d);}catch(e){setError(e.message);}finally{setLoading(false);}
 }
 return <div className="mt-2 text-xs">
  <button type="button" className="flex items-center gap-1 text-blue-700 underline" onClick={toggle} aria-expanded={open}><Paperclip size={13}/>{open?"Hide attachments":hasAttachment?"View attachments":"Check attachments"}</button>
  {open&&<div className="mt-2 space-y-1">{loading&&<p>Loading attachments…</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}{data?.files.map(f=><div key={f.id} className="border rounded p-2 flex gap-2 items-center"><span className="flex-1 break-all">{f.name} · {size(f.size)}{f.inline?" · Inline":""}</span>{f.downloadable?<a className="text-blue-700 shrink-0" href={url+"&"+new URLSearchParams({attachment:f.id})} download aria-label={"Download "+f.name}><Download size={17}/></a>:<span className="text-slate-500">Use Outlook</span>}</div>)}{data&&!data.files.length&&<p>No attachments.</p>}{data?.truncated&&<p>Only the first 100 attachments are shown.</p>}</div>}
 </div>;
}
export function SentAttachments({files}){return files?.length>0?<ul className="mt-2 space-y-1 text-xs text-slate-600">{files.map((f,i)=><li key={i} className="flex gap-1 items-center break-all"><Paperclip size={13}/>{f.name} · {size(f.size)}</li>)}</ul>:null;}
