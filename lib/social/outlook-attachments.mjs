import {createHash,randomUUID} from "node:crypto";
export const MAX_UPLOAD=2*1024*1024;
export const MAX_DOWNLOAD=25*1024*1024;
export const MAX_FILES=10;
const types={pdf:"application/pdf",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",csv:"text/csv",txt:"text/plain",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",webp:"image/webp",tif:"image/tiff",tiff:"image/tiff",bmp:"image/bmp"};
export function safeFilename(value){
 return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f/\\]/g,"_").trim().slice(0,180):"";
}
export function validateAttachments(input){
 if(input===undefined)return [];
 if(!Array.isArray(input)||input.length>MAX_FILES)throw Error("Attach up to 10 supported files.");
 let total=0;
 return input.map(f=>{
  const name=safeFilename(f?.name),ext=name.toLowerCase().split(".").pop(),type=Object.hasOwn(types,ext)?types[ext]:null,bytes=f?.contentBytes;
  if(!name||name!==f.name||!type||typeof bytes!=="string"||!bytes.length||bytes.length>Math.ceil(MAX_UPLOAD/3)*4||bytes.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(bytes))throw Error("Invalid or unsupported attachment.");
  const raw=Buffer.from(bytes,"base64");if(!raw.length||raw.toString("base64")!==bytes)throw Error("Invalid attachment encoding.");
  total+=raw.length;if(total>MAX_UPLOAD)throw Error("Attachments must total 2 MiB or less.");
  return {name,contentType:type,contentBytes:bytes,size:raw.length,sha256:createHash("sha256").update(raw).digest("hex")};
 });
}
export const metadata=files=>files.map(({name,size,contentType,sha256})=>({name,size,contentType,sha256}));
export const graphFiles=files=>files.map(({name,contentType,contentBytes})=>({"@odata.type":"#microsoft.graph.fileAttachment",name,contentType,contentBytes}));
const wrap=s=>s.match(/.{1,76}/g)?.join("\r\n")||"";
// MIME reply endpoint supports attachments. Only use where sender and verified reply-to match.
export function replyMime(prepared){
 if(prepared.recipient!==prepared.sender)throw Error("Attached replies require matching sender and reply-to.");
 const boundary="ons_"+randomUUID().replace(/-/g,"");
 const original=String(prepared.subject||"").replace(/[\r\n\u0000-\u001f\u007f]/g," ").trim();
 const title=/^re:/i.test(original)?original:"Re: "+original;
 const words=[];let part="";
 for(const ch of title){if(Buffer.byteLength(part+ch)>39){words.push(part);part="";}part+=ch;}
 if(part)words.push(part);
 const subject=words.map(w=>"=?UTF-8?B?"+Buffer.from(w).toString("base64")+"?=").join("\r\n ");
 const lines=["From: "+prepared.mailbox,"To: "+prepared.recipient,"Subject: "+subject,"MIME-Version: 1.0",'Content-Type: multipart/mixed; boundary="'+boundary+'"',"","--"+boundary,'Content-Type: text/plain; charset="UTF-8"',"Content-Transfer-Encoding: base64","",wrap(Buffer.from(prepared.content,"utf8").toString("base64"))];
 for(const file of prepared.attachments){
  const fallback=file.name.replace(/[^a-zA-Z0-9._ -]/g,"_");
  const encoded=encodeURIComponent(file.name).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16));
  lines.push("--"+boundary,"Content-Type: "+file.contentType,"Content-Transfer-Encoding: base64",'Content-Disposition: attachment; filename="'+fallback+'"; filename*=UTF-8\x27\x27'+encoded,"",wrap(file.contentBytes));
 }
 lines.push("--"+boundary+"--","");
 return Buffer.from(lines.join("\r\n"),"utf8").toString("base64");
}
export function attachmentMetadata(value){
 if(!Array.isArray(value))throw Error("Invalid attachment response.");
 return value.slice(0,100).flatMap(a=>{
  if(typeof a?.id!=="string"||!a.id||a.id.length>2000||!Number.isSafeInteger(a.size)||a.size<0)return [];
  const file=a["@odata.type"]==="#microsoft.graph.fileAttachment";
  return [{id:a.id,name:safeFilename(a.name)||"attachment",size:a.size,inline:a.isInline===true,downloadable:file&&a.size<=MAX_DOWNLOAD}];
 });
}
export function downloadDisposition(name){
 const safe=safeFilename(name)||"attachment";
 const fallback=safe.replace(/[^a-zA-Z0-9._ -]/g,"_");
 return 'attachment; filename="'+fallback+'"; filename*=UTF-8\x27\x27'+encodeURIComponent(safe).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16));
}
