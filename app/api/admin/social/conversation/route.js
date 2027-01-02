import {metadata} from "@/lib/social/outlook-attachments.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
import SocialReplyLock from "@/models/SocialReplyLock";
import SocialReply from "@/models/SocialReply";
import {socialActor,scope,sameOrigin} from "@/lib/social/access";
import {digest,emailThread,mailReplyOptions,prepareMailReply,graphToken,sendMail} from "@/lib/social/outlook.mjs";
import {dmScope,dmReplyOptions} from "@/lib/social/dm-leads.mjs";
import {findLead} from "@/lib/social/dm-lead-store";
import {threadScope,threadKey,replyOptions,prepareReply,sendPrepared} from "@/lib/social/replies.mjs";
export const dynamic="force-dynamic";
const respond=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
const validId=id=>typeof id==="string" && /^[a-f0-9]{24}$/.test(id);
const optionsFor=(row,latest,actor,conflict=false)=>conflict?{modes:[],reason:"Conflicting legacy assignments or quotations. Super Admin review required."}:dmScope(row)?dmReplyOptions(row,latest,actor):row.platform==="outlook"?mailReplyOptions(row,latest,actor):replyOptions(row,latest,actor);
const threadIdFor=(row,q)=>row.platform==="outlook"?digest(q):threadKey(row);
const replyScope=q=>q.kind==="comment"?(({externalId,...rest})=>({...rest,threadExternalId:externalId}))(q):q;
async function getContext(actor,id,persist=false){
  const row=await SocialEnquiry.findOne({_id:id,...scope(actor)}).lean();
  const q=row?.platform==="outlook"?emailThread(row):threadScope(row);
  if(!q)return null;
  if(dmScope(row)){const lead=await findLead(row,persist);return lead?{row:lead.anchor,q,latest:lead.latest,conflict:lead.conflict}:null;}
  const latest=await SocialEnquiry.findOne(q).sort({occurredAt:-1,_id:-1}).lean();
  return {row,q,latest};
}
export async function GET(req){
  try{
    const actor=await socialActor();
    if(!actor)return respond({error:"Access denied"},403);
    const id=new URL(req.url).searchParams.get("id");
    if(!validId(id))return respond({error:"Invalid enquiry"},400);
    const context=await getContext(actor,id);
    if(!context)return respond({error:"Enquiry unavailable"},404);
    const {row,q,latest,conflict}=context;
    const [incoming,outgoing]=await Promise.all([
      SocialEnquiry.find(q).sort({occurredAt:-1,_id:-1}).limit(101).select("content occurredAt hasAttachment senderName status ownerName subject senderId bodyTruncated").lean(),
      SocialReply.find(replyScope(q)).sort({createdAt:-1,_id:-1}).limit(101).select("content createdAt ownerName state mode mock attachments").lean()
    ]);
    const messages=[
      ...incoming.slice(0,100).map(x=>({id:x._id,direction:"in",content:x.content,at:x.occurredAt,name:x.senderName,attachment:x.hasAttachment,subject:x.subject,sender:x.senderId,bodyTruncated:x.bodyTruncated})),
      ...outgoing.slice(0,100).map(x=>({id:x._id,direction:"out",content:x.content,at:x.createdAt,name:x.ownerName,state:x.state,mode:x.mode,mock:x.mock,attachments:x.attachments?.map(({name,size})=>({name,size}))}))
    ].sort((a,b)=>new Date(a.at)-new Date(b.at));
    const options=optionsFor(row,latest,actor,conflict);
    if(await SocialReplyLock.exists({_id:threadIdFor(row,q)}) || outgoing.some(x=>["pending","unknown"].includes(x.state))) {options.modes=[];options.reason="Previous send is unconfirmed. Check the original social inbox before any further replies; contact an administrator.";}
    return respond({messages,...options,truncated:incoming.length>100||outgoing.length>100});
  }catch{return respond({error:"Conversation unavailable"},503);}
}
export async function POST(req){
  try{
    if(!sameOrigin(req))return respond({error:"Invalid origin"},403);
    const actor=await socialActor();
    if(!actor)return respond({error:"Access denied"},403);
    const body=await req.json();
    if(!validId(body?.id)||body.confirm!==true)return respond({error:"Explicit send confirmation required"},400);
    const context=await getContext(actor,body.id,true);
    if(!context)return respond({error:"Enquiry unavailable"},404);
    const {row,q,latest,conflict}=context;
    const options=optionsFor(row,latest,actor,conflict);
    if(row.platform!=="outlook"&&body.attachments!==undefined)return respond({error:"Attachments are supported for Outlook only"},400);
    if(!options.modes.includes(body.mode))return respond({error:options.reason||"Reply type unavailable"},403);
    let prepared;
    try{prepared=row.platform==="outlook"?prepareMailReply(row,body.message,process.env,body.attachments):prepareReply(dmScope(row)?latest:row,body.mode,body.message);}catch(e){return respond({error:e.message},400);}
    const existing=await SocialReply.findById(prepared.key).lean();
    if(existing)return respond({state:existing.state,duplicate:true},existing.state==="sent"?200:409);
    // Serialize dispatch on the latest enquiry; no timeout-based unlock (uncertain sends need review).
    let mailToken;
    if(row.platform==="outlook"&&!options.mock){try{mailToken=await graphToken();}catch{return respond({error:"Outlook authentication unavailable. Check Microsoft Graph credentials."},503);}}
    const threadId=threadIdFor(row,q);
    try{await SocialReplyLock.create({_id:threadId,replyKey:prepared.key});}
    catch(e){if(e?.code===11000)return respond({error:"Another send is in progress or an earlier send is unconfirmed."},409);throw e;}
    const releaseThread=()=>SocialReplyLock.deleteOne({_id:threadId,replyKey:prepared.key});
    const lock=await SocialEnquiry.findOneAndUpdate({_id:row._id,...scope(actor),
      ownerId:actor.user._id,status:{$in:["claimed","converted"]},replyLock:{$in:[null,""]}},
      {$set:{replyLock:prepared.key}},{new:true});
    if(!lock){await releaseThread();return respond({error:"Another send is in progress or enquiry access changed."},409);}
    const unlock=async()=>{await SocialEnquiry.updateOne({_id:row._id,replyLock:prepared.key},{$unset:{replyLock:1}});await releaseThread();};
    // Recheck latest message/window and previous uncertain outcomes after acquiring lock.
    const current=await getContext(actor,row._id);
    if(!current || !optionsFor(current.row,current.latest,actor,current.conflict).modes.includes(body.mode) || (dmScope(row)&&current.latest._id!==latest._id) ||
      await SocialReply.exists({...replyScope(q),state:{$in:["pending","unknown"]}})){
      await unlock();return respond({error:"Reply no longer available or earlier send unconfirmed."},409);
    }
    try{
      await SocialReply.create({_id:prepared.key,...replyScope(q),enquiryId:row._id,
        ownerId:actor.user._id,ownerName:actor.user.fullName,content:prepared.content,mode:body.mode,recipient:prepared.recipient,...(row.platform==="outlook"?{attachments:metadata(prepared.attachments)}:{}),state:"pending",mock:options.mock===true});
    }catch(e){await unlock();if(e?.code===11000)return respond({error:"Duplicate reply; refresh conversation."},409);throw e;}
    const result=options.mock?{state:"sent",externalId:"mock-"+prepared.key}:row.platform==="outlook"?await sendMail(prepared,mailToken):await sendPrepared(prepared,process.env.UPLOAD_POST_API_KEY);
    await SocialReply.updateOne({_id:prepared.key,state:"pending"},{$set:{state:result.state,providerId:result.externalId,providerStatus:result.providerStatus}});
    if(result.state!=="unknown")await unlock();
    return respond({state:result.state},result.state==="sent"?200:result.state==="rejected"?422:502);
  }catch{return respond({error:"Send outcome may be unconfirmed. Refresh and check the original inbox before retrying."},503);}
}

