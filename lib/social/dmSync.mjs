import { PROFILES, normalizeWebhook } from "./core.mjs";
const array = v => Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : [];
const validId = v => typeof v==="string" && /^\d{1,40}$/.test(v);

export function syncTargets(branch,platform) {
  if (!["LDH","DEL"].includes(branch)||!["instagram","facebook"].includes(platform)) return [];
  return Object.entries(PROFILES).filter(([,p])=>p.branch===branch).map(([profile,p])=>({profile,platform,branch:p.branch}));
}
export function normalizeConversation(target,conversation,env=process.env,now=Date.now()) {
  const {profile,platform,branch}=target;
  if (!Object.hasOwn(PROFILES,profile)||PROFILES[profile].branch!==branch||!["instagram","facebook"].includes(platform)) return [];
  const people=array(conversation?.participants);
  if(people.length!==2 || !people.every(p=>validId(p?.id)) || people[0].id===people[1].id)return [];
  const own=people.filter(p=>p.is_me===true);
  // Messenger Page selection is explicit; Instagram must identify the business participant.
  const configured=platform==="facebook"?PROFILES[profile].facebook:(branch==="LDH"?env.SOCIAL_CRM_IG_LDH_ID:env.SOCIAL_CRM_IG_DEL_ID);
  const accountId=configured || (env.VERCEL_ENV!=="production" && own.length===1 ? own[0].id : null);
  if(!validId(accountId)||!people.some(p=>p.id===accountId)||own.length>1|| (own.length===1&&own[0].id!==accountId))return [];
  const customer=people.find(p=>p.id!==accountId);
  return array(conversation.messages).flatMap(m=>{
    if(!m||m.is_unsupported||m.from?.id!==customer.id||typeof m.id!=="string"||!m.id||m.id.length>1500)return [];
    const to=array(m.to);
    if(to.length!==1||to[0]?.id!==accountId)return [];
    const time=m.created_time;
    if(typeof time!=="string"||!Number.isFinite(Date.parse(time))||Date.parse(time)>now||Date.parse(time)<now-7*86400000)return [];
    const text=typeof m.message==="string"?m.message:"";
    const attachments=array(m.attachments);
    const row=normalizeWebhook({event:"dm_received",profile_username:profile,platform,account_id:accountId,
      sender:{id:customer.id,name:m.from.name||customer.name,username:m.from.username||customer.username},
      message:{id:m.id,text,attachments},created_at:time});
    return row?[row]:[];
  });
}
export function testMatch(rows,exactText,now=Date.now()){
  if(typeof exactText!=="string"||!exactText.trim()||exactText.length>1000)return null;
  const candidates=[...new Map(rows.filter(r=>r.content===exactText.trim()&&r.occurredAt.getTime()>=now-86400000).map(r=>[r.key,r])).values()];
  return candidates.length===1?candidates[0]:null;
}
