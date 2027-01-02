import {aiActor} from "@/lib/ai/access";
import {gatewayConfig,sameOrigin,pacificDay,validId} from "@/lib/ai/config.mjs";
import {fixtures,getFixture,tones,questions} from "@/lib/ai/fixtures.mjs";
import {runSynthetic,AiError} from "@/lib/ai/gemini.mjs";
import {socialActor,scope} from "@/lib/social/access";
import {outlookMock,allowedMailboxes} from "@/lib/social/outlook.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
import {isMockOutlookFixture} from "@/lib/ai/outlook-fixture.mjs";
import {defaultProfile,buildTasks,updateTask,reminders} from "@/lib/ai/tasks.mjs";
export const dynamic="force-dynamic";
export const maxDuration=60;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const fail=e=>json({error:e instanceof AiError?e.message:"ONS PA unavailable."},e instanceof AiError?e.status:503);
const names={profiles:"ons_pa_preview_profiles",quota:"ons_pa_preview_quota"};
const strictly=(o,keys)=>o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const current=async a=>a.db.collection(names.profiles).findOne({_id:a.id});
const status=(row)=>({profile:row?.profile||defaultProfile(),tasks:row?.tasks||[],reminders:reminders(row?.tasks||[],row?.profile?.reminders??true),version:row?.version??0});
async function persist(a,row,fields){
 const c=a.db.collection(names.profiles);
 if(!row){try{await c.insertOne({_id:a.id,version:1,profile:defaultProfile(),tasks:[],...fields});return;}catch(e){if(e?.code===11000)throw new AiError("Refresh; another change was saved.",409);throw e;}}
 const result=await c.updateOne({_id:a.id,version:row.version},{$set:fields,$inc:{version:1}});
 if(result.modifiedCount!==1)throw new AiError("Refresh; another change was saved.",409);
}
export async function GET(){
 try{
  const a=await aiActor(),row=await current(a),cfg=gatewayConfig();
  let usage=null;
  if(a.isSuper&&cfg.mode==="gemini"){
   const q=await a.db.collection(names.quota).findOne({_id:"gemini-pilot-v1"});
   usage={requests:q?.day===pacificDay(Date.now())?q.count:0,limit:cfg.rpd};
  }
  return json({...status(row),mode:cfg.mode,reason:cfg.reason,usage,fixtures:fixtures.map(({id,subject,body})=>({id,subject,body})),questions});
 }catch(e){return fail(e);}
}
export async function POST(req){
 try{
  if(!sameOrigin(req))throw new AiError("Invalid origin.",403);
  // Bounded before parsing; refuse arbitrary prompts, content, actor IDs and attachment bytes.
  const reader=req.body?.getReader();if(!reader)throw new AiError("Invalid request.",400);
  let size=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096)throw new AiError("Request too large.",413);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw new AiError("Invalid JSON.",400);}
  const a=await aiActor(),row=await current(a);
  const ensureActor=async()=>{const fresh=await aiActor();if(fresh.id!==a.id)throw new AiError("Admin session changed.",403);};
  if(strictly(body,["action","tone","reminders"])&&body.action==="profile"&&tones.includes(body.tone)&&typeof body.reminders==="boolean"){
   await persist(a,row,{profile:{tone:body.tone,reminders:body.reminders}});return json(status(await current(a)));
  }
  if(strictly(body,["action","id","change","version"])&&body.action==="task"&&getFixture(body.id)&&Number.isSafeInteger(body.version)){
   const tasks=updateTask(row?.tasks||[],body.id,body.change,body.version);if(!tasks)throw new AiError("Task changed or unavailable.",409);
   await persist(a,row,{tasks});return json(status(await current(a)));
  }
  if(strictly(body,["action","id"])&&body.action==="outlook-reply"&&validId(body.id)){
   const authorize=async()=>{
    if(!outlookMock())throw new AiError("Only the Outlook demo is supported.",403);
    const actor=await socialActor();
    if(!actor||String(actor.user._id)!==a.id)throw new AiError("Mailbox unavailable.",403);
    const source=await SocialEnquiry.findOne({_id:body.id,platform:"outlook",...scope(actor)}).select("_id platform kind branch profile accountId externalId conversationId subject senderId replyTo content bodyTruncated hasAttachment ownerId status").lean();
    if(!isMockOutlookFixture(source)||String(source.ownerId)!==a.id||!["claimed","converted"].includes(source.status)||!allowedMailboxes(actor).some(m=>m.address===source.accountId&&m.send))throw new AiError("Claim the authorized synthetic email before drafting.",403);
   };
   await authorize();
   const output=await runSynthetic({operation:"reply",id:"freight",tone:row?.profile?.tone||"professional",user:a.id,collection:a.db.collection(names.quota)});
   await ensureActor();await authorize();return json(output);
  }
  const op=body?.action;
  if((["analyze","extract"].includes(op)&&strictly(body,["action"]))||
     (op==="reply"&&strictly(body,["action","id"])&&getFixture(body.id))||
     (op==="chat"&&strictly(body,["action","id"])&&questions.includes(body.id))){
   const output=await runSynthetic({operation:op,id:body.id,tone:row?.profile?.tone||"professional",user:a.id,collection:a.db.collection(names.quota)});
   await ensureActor();
   if(op==="analyze"){
    const tasks=buildTasks(output.result,row?.tasks||[]);await persist(a,row,{tasks});return json({...status(await current(a)),mode:output.mode,analysis:output.result});
   }
   return json(output);
  }
  throw new AiError("Only fixed synthetic fixture actions are accepted.",400);
 }catch(e){return fail(e);}
}
