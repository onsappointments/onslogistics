import {createHmac,timingSafeEqual} from "node:crypto";
import {socialActor,sameOrigin} from "@/lib/social/access";
import {allowedMailboxes,outlookMock,graphToken,normalizeMail,readMailHistory,readHistoricalMail} from "@/lib/social/outlook.mjs";
import {historyRange,previewRow} from "@/lib/social/mail-retention.mjs";
import {storeEnquiry} from "@/lib/social/store";
export const dynamic="force-dynamic";
export const maxDuration=30;
const respond=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const signature=payload=>createHmac("sha256",process.env.NEXTAUTH_SECRET).update("outlook-history-v1:"+payload).digest("base64url");
function cursorFor(next,mailbox,range,actor){
 if(!next||!process.env.NEXTAUTH_SECRET)return null;
 const payload=Buffer.from(JSON.stringify({next,mailbox,range,actor:String(actor.user._id),expires:Date.now()+15*60000})).toString("base64url");
 return payload+"."+signature(payload);
}
function cursorValue(cursor,mailbox,range,actor){
 if(cursor==null)return null;
 if(!process.env.NEXTAUTH_SECRET||typeof cursor!=="string"||cursor.length>12000)throw Error("Invalid history page.");
 const [payload,sig,...rest]=cursor.split(".");
 if(!payload||!sig||rest.length)throw Error("Invalid history page.");
 const expected=Buffer.from(signature(payload)),provided=Buffer.from(sig);
 if(expected.length!==provided.length||!timingSafeEqual(expected,provided))throw Error("Invalid history page.");
 const data=JSON.parse(Buffer.from(payload,"base64url").toString());
 if(data.mailbox!==mailbox||data.actor!==String(actor.user._id)||data.expires<Date.now()||JSON.stringify(data.range)!==JSON.stringify(range))throw Error("History page expired or mailbox changed.");
 return data.next;
}
function demoRow(mailbox,range){
 return normalizeMail(mailbox,{id:"demo-historical-"+range.start.slice(0,10),conversationId:"demo-history-"+range.start.slice(0,10),subject:"Historical freight enquiry (demo)",from:{emailAddress:{address:"customer@example.invalid",name:"Demo customer"}},receivedDateTime:range.start,bodyPreview:"Demo older email. Open to render the original sample.",hasAttachments:false});
}
export async function POST(req){
 try{
  if(!sameOrigin(req))return respond({error:"Invalid origin"},403);
  const actor=await socialActor(),body=await req.json();
  const mailbox=allowedMailboxes(actor).find(m=>m.address===body?.mailbox);
  if(!mailbox)return respond({error:"Mailbox access denied"},403);
  const mock=outlookMock();
  let range;try{range=historyRange(body.from,body.to);}catch(e){return respond({error:e.message},400);}
  if(body.action==="search"){
   let next;try{next=cursorValue(body.cursor,mailbox.address,range,actor);}catch(e){return respond({error:e.message},400);}
   const result=mock?{rows:[demoRow(mailbox,range)].filter(Boolean),nextLink:null}:await readMailHistory(mailbox,await graphToken(),range,next);
   return respond({rows:result.rows.map(r=>({externalId:r.externalId,subject:r.subject,senderName:r.senderName,senderId:r.senderId,occurredAt:r.occurredAt,content:r.content,hasAttachment:r.hasAttachment})),cursor:cursorFor(result.nextLink,mailbox.address,range,actor),more:!!result.nextLink,mock});
  }
  if(body.action!=="open")return respond({error:"Invalid history action"},400);
  if(!mock&&process.env.OUTLOOK_CRM_INGEST_ENABLED!=="true")return respond({error:"Outlook ingestion disabled"},503);
  const row=mock?demoRow(mailbox,range):await readHistoricalMail(mailbox,await graphToken(),body.externalId);
  if(!row||row.externalId!==body.externalId||row.occurredAt<new Date(range.start)||row.occurredAt>=new Date(range.end))return respond({error:"Incoming message unavailable for this date range"},404);
  const now=new Date();
  await storeEnquiry({...previewRow(row),createdAt:now,updatedAt:now});
  return respond({id:row._id,mock});
 }catch{return respond({error:"Historical email unavailable. Try a narrower range or retry later."},503);}
}
