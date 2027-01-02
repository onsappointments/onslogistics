import {metadata} from "@/lib/social/outlook-attachments.mjs";
import {socialActor,sameOrigin} from "@/lib/social/access";
import {allowedMailboxes,outlookMock,outlookOutbound,normalizeMail,graphToken,readInbox,prepareCompose,sendMail} from "@/lib/social/outlook.mjs";
import {storeEnquiry} from "@/lib/social/store";
import SocialReply from "@/models/SocialReply";
export const maxDuration=60;
const respond=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 try{
  const actor=await socialActor();const boxes=allowedMailboxes(actor);
  if(!boxes.length)return respond({error:"Outlook access denied"},403);
  const sent=await SocialReply.find({platform:"outlook",mode:"email-compose",$or:boxes.map(m=>({branch:m.branch,accountId:m.address}))}).sort({createdAt:-1}).limit(30).select("accountId branch recipient subject content ownerName state mock createdAt attachments").lean();
  return respond({sent,mailboxes:boxes.map(m=>({address:m.address,branch:m.branch,read:m.read,send:m.send,manage:m.manage})),canSync:true,canSend:outlookOutbound()||outlookMock(),mock:outlookMock(),canConvert:actor.canConvert,isSuper:actor.isSuper});
 }catch{return respond({error:"Outlook unavailable"},503);}
}
export async function POST(req){
 try{
  if(!sameOrigin(req))return respond({error:"Invalid origin"},403);
  const actor=await socialActor();if(!actor)return respond({error:"Access denied"},403);
  const body=await req.json();
  const mailbox=allowedMailboxes(actor).find(m=>m.address===body?.mailbox);
  if(!mailbox)return respond({error:"Outlook mailbox unavailable or access denied"},403);
  const mock=outlookMock();
  if(body.action==="sync"){
    // Any explicitly assigned read grant may import that mailbox.
    if(!mock&&process.env.OUTLOOK_CRM_INGEST_ENABLED!=="true")return respond({error:"Outlook ingestion disabled"},503);
    const result=mock?{scanned:1,truncated:false,rows:[normalizeMail(mailbox,{id:"demo-inbound-1",conversationId:"demo-thread-1",subject:"Test freight quotation enquiry",from:{emailAddress:{address:"customer@example.invalid",name:"Demo customer"}},receivedDateTime:new Date().toISOString(),body:{contentType:"text",content:"Please quote customs clearance for one container from Shanghai to Ludhiana."}})]}:await readInbox(mailbox,await graphToken());
    let imported=0,duplicates=0;
    for(const row of result.rows.filter(Boolean)){if(await storeEnquiry({...row,createdAt:new Date(),updatedAt:new Date()}))imported++;else duplicates++;}
    return respond({scanned:result.scanned,imported,duplicates,skipped:result.scanned-result.rows.filter(Boolean).length,truncated:result.truncated,mock});
  }
  if(body.action!=="compose"||body.confirm!==true)return respond({error:"Explicit confirmation required"},400);
  if(!mailbox.send)return respond({error:"Send permission required"},403);
  if(!mock&&!outlookOutbound())return respond({error:"Outlook sending disabled"},503);
  let prepared;try{prepared=prepareCompose(mailbox,body.recipient,body.subject,body.message,body.attachments);}catch(e){return respond({error:e.message},400);}
  let token;if(!mock)token=await graphToken();
  try{await SocialReply.create({_id:prepared.key,platform:"outlook",branch:mailbox.branch,profile:mailbox.profile,accountId:mailbox.address,kind:"message",enquiryId:"compose",ownerId:actor.user._id,ownerName:actor.user.fullName,mode:"email-compose",recipient:prepared.recipient,subject:prepared.subject,content:prepared.content,attachments:metadata(prepared.attachments),state:"pending",mock});}
  catch(e){if(e?.code===11000)return respond({error:"Identical email already recorded. Check sent history before retrying."},409);throw e;}
  const result=mock?{state:"sent"}:await sendMail(prepared,token);
  await SocialReply.updateOne({_id:prepared.key,state:"pending"},{$set:{state:result.state,providerStatus:result.providerStatus}});
  return respond({state:result.state,mock},result.state==="sent"?200:result.state==="rejected"?422:502);
 }catch{return respond({error:"Outlook operation unavailable or unconfirmed. Check Outlook before retrying."},503);}
}

