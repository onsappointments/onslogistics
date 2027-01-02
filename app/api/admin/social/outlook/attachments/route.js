import {socialActor,scope} from "@/lib/social/access";
import {emailThread,outlookMock,graphToken,listMailAttachments,downloadMailAttachment} from "@/lib/social/outlook.mjs";
import {downloadDisposition,MAX_DOWNLOAD} from "@/lib/social/outlook-attachments.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
export const dynamic="force-dynamic";
export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const json=(body,status=200)=>Response.json(body,{status,headers});
export async function GET(req){
 try{
  const actor=await socialActor();if(!actor)return json({error:"Access denied"},403);
  const p=new URL(req.url).searchParams,id=p.get("id"),aid=p.get("attachment");
  if(!/^[a-f0-9]{24}$/.test(id||"")||(aid!==null&&(!aid||aid.length>2000)))return json({error:"Invalid attachment request"},400);
  const row=await SocialEnquiry.findOne({_id:id,platform:"outlook",...scope(actor)}).lean();
  if(!row||!emailThread(row))return json({error:"Email unavailable"},404);
  const mock=outlookMock(),token=mock?null:await graphToken();
  const demo="Synthetic ONS attachment for preview testing. No customer data.\n";
  const result=mock?{files:[{id:"demo-file",name:"demo.txt",size:Buffer.byteLength(demo),downloadable:true,inline:false}],truncated:false}:await listMailAttachments(row,token);
  if(aid===null)return json(result);
  const file=result.files.find(f=>f.id===aid);
  if(!file?.downloadable)return json({error:"File unavailable or exceeds download limit"},404);
  const downloadHeaders={...headers,"Content-Type":"application/octet-stream","Content-Disposition":downloadDisposition(file.name),"Content-Security-Policy":"sandbox"};
  if(mock)return new Response(demo,{headers:downloadHeaders});
  const res=await downloadMailAttachment(row,aid,token);
  if(!res.ok||!res.body||Number(res.headers.get("content-length"))>MAX_DOWNLOAD)return json({error:"Attachment download unavailable"},502);
  // Stream raw bytes through the authenticated endpoint, without storing customer files.
  let bytes=0;const bounded=res.body.pipeThrough(new TransformStream({transform(chunk,controller){bytes+=chunk.byteLength;if(bytes>MAX_DOWNLOAD)throw Error("Attachment exceeds limit");controller.enqueue(chunk);}}));
  return new Response(bounded,{headers:downloadHeaders});
 }catch{return json({error:"Unable to retrieve Outlook attachments"},503);}
}
