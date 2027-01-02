import {socialActor,socialDb} from "@/lib/social/access";
import {allowedMailboxes} from "@/lib/social/outlook.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
import SocialReply from "@/models/SocialReply";
import Job from "@/models/Job";
import {aiActor} from "@/lib/ai/access";
import {workDemo} from "@/lib/ai/work-demo.mjs";
import {productionLocalEnabled,templateIds,checklistIds} from "@/lib/ai/live.mjs";
import {workScope,buildWork,applyDecision,decisionFor,localDraft,threadTuple,jobScope,matchJob} from "@/lib/ai/work.mjs";
import {gatewayConfig,sameOrigin,validId,pilotEnabled} from "@/lib/ai/config.mjs";
import {runSynthetic,AiError} from "@/lib/ai/gemini.mjs";
export const dynamic="force-dynamic";
export const maxDuration=45;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function actor(){
 if(pilotEnabled()){
  const demo=await aiActor();
  return {a:{user:{_id:demo.id,role:"admin",adminType:demo.isSuper?"super_admin":"admin"}},boxes:[{branch:"LDH",profile:"outlook:ldh",address:"demo@example.invalid"}],demo:true,db:demo.db};
 }
 if(!productionLocalEnabled())throw new AiError("Production PA is not enabled.",404);
 const a=await socialActor();if(!a)throw new AiError("Admin mailbox access required.",403);
 const boxes=allowedMailboxes(a);
 if(!boxes.length)throw new AiError("No permitted Outlook mailbox.",403);
 return {a,boxes,demo:false};
}
const fail=e=>json({error:e instanceof AiError?e.message:"ONS PA unavailable."},e instanceof AiError?e.status:503);
const LIMIT=400;
async function work(ctx){
 const {a,boxes,demo}=ctx;
 const rows=demo?workDemo(a.user._id).rows:await SocialEnquiry.find(workScope(boxes,a.user._id)).select("_id branch profile platform kind conversationId subject accountId occurredAt ownerId hasAttachment content bodyTruncated retentionCompactedAt").sort({occurredAt:-1,_id:-1}).limit(LIMIT+1).maxTimeMS(10000).lean();
 const incoming=rows.slice(0,LIMIT);
 const tuples=[...new Map(incoming.filter(x=>x.conversationId).map(x=>[JSON.stringify(threadTuple(x)),{branch:x.branch,profile:x.profile,accountId:x.accountId,conversationId:x.conversationId}])).values()];
 // Only confirmed ERP replies by this admin, in the exact visible conversation set.
 const replies=demo?workDemo(a.user._id).replies:tuples.length?await SocialReply.find({platform:"outlook",kind:"message",mode:"email",state:"sent",mock:{$ne:true},ownerId:a.user._id,$or:tuples}).select("_id branch profile accountId conversationId mode state mock ownerId content createdAt").sort({createdAt:-1,_id:-1}).limit(LIMIT+1).maxTimeMS(10000).lean():[];
 const tasks=buildWork(incoming,replies.slice(0,LIMIT),a.user._id).slice(0,600);
 const db=demo?ctx.db:(await socialDb()).connection.db,collection=db.collection(demo?"ons_pa_preview_work_decisions":"ons_pa_work_decisions"),owner=String(a.user._id);
 const decisions=await collection.find({_id:{$in:tasks.map(t=>owner+":"+t.id)},owner},{projection:{_id:1,revision:1,state:1,version:1,until:1}}).toArray();
 const byId=new Map(decisions.map(d=>[d._id,d]));
 return {tasks:tasks.map(t=>applyDecision(t,byId.get(owner+":"+t.id))),collection,owner,partial:rows.length>LIMIT||replies.length>LIMIT||tasks.length>=600};
}
async function verifySame(ctx){
 const {a,boxes,demo}=ctx;
 const fresh=await actor();
 const key=list=>list.map(m=>[m.branch,m.profile,m.address].join("|")).sort().join(",");
 if(fresh.demo!==demo||String(fresh.a.user._id)!==String(a.user._id)||fresh.a.user.adminType!==a.user.adminType||key(fresh.boxes)!==key(boxes))throw new AiError("Mailbox access changed; refresh.",403);
}
export async function GET(req){
 try{
  const ctx=await actor(),{a,boxes,demo}=ctx,cfg=gatewayConfig();
  if(new URL(req.url).searchParams.get("capability")==="true")return json({enabled:true,mode:"local"});
  const {tasks,partial}=await work(ctx);
  const allRefs=[...new Set(tasks.flatMap(t=>t.refs))],refs=allRefs.slice(0,200);
  let jobs=[],matchLimited=allRefs.length>200;
  if(!demo&&refs.length){try{jobs=await Job.find(jobScope(refs,a.user)).select("_id jobId jobNumber containerNumber containers.containerNumber status").limit(401).maxTimeMS(5000).lean();if(jobs.length>400){jobs=[];matchLimited=true;}}catch{matchLimited=true;}}
  await verifySame(ctx);
  return json({enabled:true,mode:"local",demo,mailboxes:boxes.length,tasks:tasks.map(t=>({...t,job:t.refs.every(r=>refs.includes(r))?matchJob(t.refs,jobs):null})),partial,matchLimited,templateMode:cfg.mode});
 }catch(e){return fail(e);}
}
async function payload(req){
 const reader=req.body?.getReader();if(!reader)throw new AiError("Invalid request.",400);
 let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512)throw new AiError("Request too large.",413);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw new AiError("Invalid request.",400);}
}
const exact=(body,keys)=>body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).length===keys.length&&keys.every(k=>Object.hasOwn(body,k));
export async function POST(req){
 try{
  if(!sameOrigin(req))throw new AiError("Invalid origin.",403);
  const ctx=await actor(),{a,boxes,demo}=ctx,body=await payload(req);
  // Separate immutable, generic-only Gemini operation. No source text or identity goes to provider.
  if(exact(body,["action","id"])&&((body.action==="template"&&templateIds.includes(body.id))||(body.action==="checklist"&&checklistIds.includes(body.id)))){
   const db=demo?ctx.db:(await socialDb()).connection.db;
   const result=await runSynthetic({operation:body.action,id:body.id,user:String(a.user._id),collection:db.collection(demo?"ons_pa_preview_quota":"ons_pa_production_quota")});
   await verifySame(ctx);return json(result);
  }
  if(!exact(body,["action","id","revision","version"])||!validId(body.id)||!validId(body.revision)||!Number.isSafeInteger(body.version)||body.version<0||!["done","open","waiting","snooze","draft"].includes(body.action))throw new AiError("Invalid task action.",400);
  const {tasks,collection,owner}=await work(ctx),task=tasks.find(t=>t.id===body.id);
  if(!task||task.revision!==body.revision||task.version!==body.version)throw new AiError("Task changed or unavailable. Refresh your work queue.",409);
  // Revalidate current source assignment and exact grant before returning or storing.
  await verifySame(ctx);
  if(!demo&&!await SocialEnquiry.exists({...workScope(boxes,a.user._id),_id:task.sourceId}))throw new AiError("Source no longer available.",403);
  if(body.action==="draft")return json({text:localDraft(task),mode:"local"});
  const _id=owner+":"+task.id;
  const decision={...decisionFor(task,{version:task.version},body.action),owner};
  if(!task.version){try{await collection.insertOne({_id,...decision});}catch(e){if(e?.code===11000)throw new AiError("Task changed. Refresh.",409);throw e;}}
  else{const result=await collection.updateOne({_id,owner,version:task.version},{$set:decision});if(result.modifiedCount!==1)throw new AiError("Task changed. Refresh.",409);}
  return json({ok:true});
 }catch(e){return fail(e);}
}
