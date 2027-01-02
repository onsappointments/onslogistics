import SocialEnquiry from "@/models/SocialEnquiry";
import SocialReply from "@/models/SocialReply";
import Job from "@/models/Job";
import {aiActor} from "@/lib/ai/access";
import {workDemo} from "@/lib/ai/work-demo.mjs";
import {erpDemo} from "@/lib/ai/erp-demo.mjs";
import {erpActor,loadErp,revalidateErpTask} from "@/lib/ai/erp-access";
import {buildJobWork,buildQuoteWork,enrichEmailTasks,rankDaily,contextRecords} from "@/lib/ai/erp-work.mjs";
import {productionLocalEnabled,templateIds,checklistIds} from "@/lib/ai/live.mjs";
import {workScope,buildWork,applyDecision,decisionFor,localDraft,threadTuple,jobScope,matchJob} from "@/lib/ai/work.mjs";
import {gatewayConfig,sameOrigin,validId,pilotEnabled} from "@/lib/ai/config.mjs";
import {runSynthetic,AiError} from "@/lib/ai/gemini.mjs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function actor(){
 if(pilotEnabled()){
  const demo=await aiActor();
  return {a:{user:{_id:demo.id,role:"admin",adminType:demo.isSuper?"super_admin":"admin"},socialBranches:[]},boxes:[{branch:"LDH",profile:"outlook:ldh",address:"demo@example.invalid"}],demo:true,db:demo.db};
 }
 if(!productionLocalEnabled())throw new AiError("Production PA is not enabled.",404);
 return erpActor(); // ERP-only administrators need no mailbox grant.
}
const fail=e=>json({error:e instanceof AiError?e.message:"ONS PA unavailable."},e instanceof AiError?e.status:503);
const LIMIT=400;
async function emailWork(ctx){
 const {a,boxes,demo}=ctx;
 const fictional=demo?workDemo(a.user._id):null;
 const rows=fictional?fictional.rows:boxes.length?await SocialEnquiry.find(workScope(boxes,a.user._id)).select("_id branch profile platform kind conversationId subject accountId occurredAt ownerId hasAttachment content bodyTruncated retentionCompactedAt").sort({occurredAt:-1,_id:-1}).limit(LIMIT+1).maxTimeMS(8000).lean():[];
 const incoming=rows.slice(0,LIMIT);
 const tuples=[...new Map(incoming.filter(x=>x.conversationId).map(x=>[JSON.stringify(threadTuple(x)),{branch:x.branch,profile:x.profile,accountId:x.accountId,conversationId:x.conversationId}])).values()];
 const replies=fictional?fictional.replies:tuples.length?await SocialReply.find({platform:"outlook",kind:"message",mode:"email",state:"sent",mock:{$ne:true},ownerId:a.user._id,$or:tuples}).select("_id branch profile accountId conversationId mode state mock ownerId content createdAt").sort({createdAt:-1,_id:-1}).limit(LIMIT+1).maxTimeMS(8000).lean():[];
 const tasks=buildWork(incoming,replies.slice(0,LIMIT),a.user._id);
 return {tasks:tasks.slice(0,600),partial:rows.length>LIMIT||replies.length>LIMIT||tasks.length>600};
}
async function work(ctx){
 const {a,demo,db}=ctx,user=a.user,now=Date.now();
 // Any source query failure is explicit; never make a partial source look empty.
 const [mail,erp]=await Promise.all([emailWork(ctx),demo?Promise.resolve(erpDemo(user,now)):loadErp(ctx)]);
 const erpTasks=[...buildJobWork(erp.jobs,user,now),...buildQuoteWork(erp.quotes,user,erp.linkedQuoteIds,now)];
 const allRefs=[...new Set(mail.tasks.flatMap(t=>t.refs))],refs=allRefs.slice(0,200);
 let jobs=demo?erp.jobs:[],matchLimited=allRefs.length>200;
 if(!demo&&refs.length){try{jobs=await Job.find(jobScope(refs,user)).select("_id jobId jobNumber containerNumber containers.containerNumber status").limit(401).maxTimeMS(5000).lean();if(jobs.length>400){jobs=[];matchLimited=true;}}catch{matchLimited=true;}}
 const matches=new Map(mail.tasks.map(t=>[t.id,t.refs.every(r=>refs.includes(r))?matchJob(t.refs,jobs):null]));
 const candidates=[...enrichEmailTasks(mail.tasks,erpTasks,matches,erp.quotes),...erpTasks];
 // Reserve space for both streams and keep higher-priority candidates when bounded.
 const bounded=rankDaily(candidates.map(t=>({...t,state:t.suggested,reminder:t.reminderAt<=now}))).slice(0,1000);
 const collection=db.collection(demo?"ons_pa_preview_work_decisions":"ons_pa_work_decisions"),owner=String(user._id);
 const decisions=await collection.find({_id:{$in:bounded.map(t=>owner+":"+t.id)},owner},{projection:{_id:1,revision:1,state:1,version:1,until:1}}).toArray();
 const byId=new Map(decisions.map(d=>[d._id,d]));
 const tasks=rankDaily(bounded.map(t=>applyDecision(t,byId.get(owner+":"+t.id),now)));
 // Return source counts of records scanned, not a misleading total of the entire database.
 return {tasks,records:contextRecords(erp,user),collection,owner,partial:mail.partial||erp.partial||candidates.length>1000,matchLimited,coverage:{jobs:erp.jobs.length,quotes:erp.quotes.length,finalized:erp.quotes.filter(q=>["sent_to_client","client_approved"].includes(q.technical?.status)).length,mailboxes:ctx.boxes.length}};
}
async function verifySame(ctx){
 const {a,boxes,demo}=ctx,fresh=await actor();
 const key=list=>JSON.stringify(list.map(m=>[m.branch,m.profile,m.address]).sort());
 const branches=x=>JSON.stringify([...(x.socialBranches||[])].sort());
 if(fresh.demo!==demo||String(fresh.a.user._id)!==String(a.user._id)||fresh.a.user.adminType!==a.user.adminType||key(fresh.boxes)!==key(boxes)||branches(fresh.a)!==branches(a))throw new AiError("Work access changed; refresh.",403);
 return fresh;
}
export async function GET(req){
 try{
  const ctx=await actor(),{boxes,demo}=ctx,cfg=gatewayConfig();
  if(new URL(req.url).searchParams.get("capability")==="true")return json({enabled:true,mode:"local"});
  const {tasks,records,partial,matchLimited,coverage}=await work(ctx);
  await verifySame(ctx);
  return json({enabled:true,mode:"local",demo,mailboxes:boxes.length,tasks,records,partial,matchLimited,coverage,templateMode:cfg.mode});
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
  const ctx=await actor(),{a,demo,db}=ctx,body=await payload(req);
  // Immutable generic prompt only; no ERP data, email, identifiers or user text.
  if(exact(body,["action","id"])&&((body.action==="template"&&templateIds.includes(body.id))||(body.action==="checklist"&&checklistIds.includes(body.id)))){
   const result=await runSynthetic({operation:body.action,id:body.id,user:String(a.user._id),collection:db.collection(demo?"ons_pa_preview_quota":"ons_pa_production_quota")});
   await verifySame(ctx);return json(result);
  }
  if(!exact(body,["action","id","revision","version"])||!validId(body.id)||!validId(body.revision)||!Number.isSafeInteger(body.version)||body.version<0||!["done","open","waiting","snooze","draft"].includes(body.action))throw new AiError("Invalid task action.",400);
  const {tasks,collection,owner}=await work(ctx),task=tasks.find(t=>t.id===body.id);
  if(!task||task.revision!==body.revision||task.version!==body.version)throw new AiError("Task changed or unavailable. Refresh your work queue.",409);
  const fresh=await verifySame(ctx);
  if(!demo){
   if(task.source==="email"){
    const ids=[...new Set([task.sourceId,task.evidenceId].filter(Boolean))];
    if(!fresh.boxes.length||await SocialEnquiry.countDocuments({...workScope(fresh.boxes,fresh.a.user._id),_id:{$in:ids}})!==ids.length)throw new AiError("Source no longer available.",403);
   }else if(!await revalidateErpTask(fresh,task))throw new AiError("ERP source no longer available.",403);
  }
  if(body.action==="draft"){
   if(task.source!=="email")throw new AiError("Open the ERP workflow to act on this record.",400);
   return json({text:localDraft(task),mode:"local"});
  }
  const _id=owner+":"+task.id,decision={...decisionFor(task,{version:task.version},body.action),owner};
  if(!task.version){try{await collection.insertOne({_id,...decision});}catch(e){if(e?.code===11000)throw new AiError("Task changed. Refresh.",409);throw e;}}
  else{const result=await collection.updateOne({_id,owner,version:task.version},{$set:decision});if(result.modifiedCount!==1)throw new AiError("Task changed. Refresh.",409);}
  return json({ok:true});
 }catch(e){return fail(e);}
}
