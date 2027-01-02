import {socialActor,socialDb} from "@/lib/social/access";
import {allowedMailboxes} from "@/lib/social/outlook.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
import {productionLocalEnabled,liveMailboxFilter,prioritizeMail,templateIds} from "@/lib/ai/live.mjs";
import {gatewayConfig,sameOrigin} from "@/lib/ai/config.mjs";
import {runSynthetic,AiError} from "@/lib/ai/gemini.mjs";
export const dynamic="force-dynamic";
export const maxDuration=45;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function actor(){
 if(!productionLocalEnabled())throw new AiError("Production PA is not enabled.",404);
 const a=await socialActor();if(!a)throw new AiError("Admin mailbox access required.",403);
 const boxes=allowedMailboxes(a);
 if(!boxes.length)throw new AiError("No permitted Outlook mailbox.",403);
 return {a,boxes};
}
const fail=e=>json({error:e instanceof AiError?e.message:"ONS PA unavailable."},e instanceof AiError?e.status:503);
export async function GET(req){
 try{
  const {a,boxes}=await actor(),cfg=gatewayConfig();
  // A capability lookup must not retrieve any email.
  if(new URL(req.url).searchParams.get("capability")==="true")return json({enabled:true,mode:"local"});
  const rows=await SocialEnquiry.find(liveMailboxFilter(boxes,a.user._id)).select("_id subject accountId occurredAt ownerId hasAttachment").sort({occurredAt:-1,_id:-1}).limit(101).lean();
  const tasks=rows.slice(0,100).map(r=>prioritizeMail(r)).sort((x,y)=>x.priority.localeCompare(y.priority)||new Date(y.occurredAt)-new Date(x.occurredAt));
  return json({enabled:true,mode:"local",mailboxes:boxes.length,tasks,partial:rows.length>100,templateMode:cfg.mode});
 }catch(e){return fail(e);}
}
export async function POST(req){
 try{
  if(!sameOrigin(req))throw new AiError("Invalid origin.",403);
  const {a}=await actor();
  const reader=req.body?.getReader();if(!reader)throw new AiError("Invalid request.",400);
  let size=0;const chunks=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>512)throw new AiError("Request too large.",413);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw new AiError("Invalid request.",400);}
  if(!body||typeof body!=="object"||Object.keys(body).length!==2||body.action!=="template"||!templateIds.includes(body.id))throw new AiError("Only generic template requests are supported.",400);
  // No source ID, customer field, subject, body, attachment, or user draft enters Gemini.
  const db=await socialDb();
  const result=await runSynthetic({operation:"template",id:body.id,user:String(a.user._id),collection:db.connection.db.collection("ons_pa_production_quota")});
  const fresh=await actor();if(String(fresh.a.user._id)!==String(a.user._id))throw new AiError("Session changed.",403);
  return json(result);
 }catch(e){return fail(e);}
}
