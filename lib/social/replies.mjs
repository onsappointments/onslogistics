import { createHash } from "node:crypto";
import { PROFILES } from "./core.mjs";

export function threadScope(row) {
  if (!row || !Object.hasOwn(PROFILES,row.profile) || PROFILES[row.profile].branch!==row.branch ||
      !["facebook","instagram"].includes(row.platform) || !row.accountId || !row.senderId ||
      (row.platform==="facebook" && row.accountId!==PROFILES[row.profile].facebook)) return null;
  const base={branch:row.branch,profile:row.profile,platform:row.platform,accountId:row.accountId,kind:row.kind};
  if (row.kind==="message") return {...base,senderId:row.senderId};
  if (row.kind==="comment" && row.externalId) return {...base,externalId:row.externalId};
  return null;
}
export function outboundEnabled(env=process.env) {
  // No real customer sends from preview or development, even with production API credentials.
  return env.VERCEL_ENV==="production" && env.SOCIAL_CRM_ENABLED==="true" &&
    env.SOCIAL_CRM_OUTBOUND_ENABLED==="true" && Boolean(env.UPLOAD_POST_API_KEY);
}
export function mockEnabled(env=process.env) {
  return env.VERCEL_ENV!=="production" && env.SOCIAL_CRM_ENABLED==="true" && env.SOCIAL_CRM_REPLY_MOCK==="true";
}
export function threadKey(row) {
  return createHash("sha256").update(JSON.stringify(threadScope(row))).digest("hex");
}
export function replyOptions(row, latest, actor, env=process.env, now=Date.now()) {
  if (!threadScope(row)) return {modes:[],reason:"Unsupported or incomplete account identity."};
  if (!outboundEnabled(env) && !mockEnabled(env)) return {modes:[],reason:"Live replies are disabled in this environment."};
  if (!actor || !actor.branches.includes(row.branch) || String(row.ownerId)!==String(actor.user._id) || !["claimed","converted"].includes(row.status)) return {modes:[],reason:"Claim the enquiry before replying. Only the assigned employee can send."};
  if (!mockEnabled(env) && row.platform==="instagram" && row.accountId!==(row.branch==="DEL"?env.SOCIAL_CRM_IG_DEL_ID:env.SOCIAL_CRM_IG_LDH_ID)) return {modes:[],reason:"Instagram account identity has not been verified."};
  if (row.kind==="message") {
    if (row._id!==latest?._id) return {modes:[],reason:"Open the latest incoming message in this conversation to reply."};
    if (!latest.replyTimestampVerified) return {modes:[],reason:"No verified incoming message timestamp; wait for a fresh message."};
    const age=now-new Date(latest.occurredAt).getTime();
    if (!Number.isFinite(age)||age<0||age>=86400000) return {modes:[],reason:"The standard 24-hour reply window has closed."};
    return {modes:["dm"],reason:"",mock:mockEnabled(env)};
  }
  if(row.platform==="facebook" && !row.postId?.startsWith(row.accountId+"_")) return {modes:[],reason:"Facebook post ownership could not be verified."};
  return {modes:["public"],reason:"",mock:mockEnabled(env)};
}
export function prepareReply(row,mode,message) {
  if (!threadScope(row) || typeof message!=="string" || !message.trim() || message.length>1000) throw new Error("Enter a reply of 1–1000 characters.");
  const content=message.trim();
  const body={platform:row.platform,user:row.profile,message:content};
  let path;
  if (mode==="dm" && row.kind==="message") {
    path="dms/send";body.recipient_id=row.senderId;
    if(row.platform==="facebook")body.page_id=row.accountId;
  } else if(mode==="public" && row.kind==="comment") {
    path=row.platform==="instagram"?"comments/public-reply":"comments/create";
    body.comment_id=row.externalId;
  } else throw new Error("Invalid reply type.");
  const key=createHash("sha256").update(JSON.stringify([threadScope(row),row._id,mode,content])).digest("hex");
  return {path,body,key,content};
}
export async function sendPrepared(prepared,key,fetcher=fetch) {
  // No automatic retry: a timeout may mean the provider accepted the message.
  try {
    const response=await fetcher("https://api.upload-post.com/api/uploadposts/"+prepared.path,{
      method:"POST",headers:{Authorization:"Apikey "+key,"Content-Type":"application/json"},
      body:JSON.stringify(prepared.body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)
    });
    const result=await response.json();
    const externalId=result.message_id||result.comment_id||result.reply_id||result.id;
    if(response.ok && result.success===true && typeof externalId==="string" && externalId.length) return {state:"sent",externalId:externalId.slice(0,1500)};
    if([400,401,403,404,429].includes(response.status) && result.success===false) return {state:"rejected",providerStatus:response.status};
    return {state:"unknown",providerStatus:response.status};
  } catch {return {state:"unknown"};}
}
