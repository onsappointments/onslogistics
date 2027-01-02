import {productionLocalEnabled} from "./live.mjs";
// Keep the pilot isolated even if a production env variable is accidentally enabled.
const models=new Set(["gemini-2.5-flash","gemini-2.5-flash-lite","gemini-3.1-flash-lite","gemini-3.5-flash-lite","gemini-3.5-flash","gemini-3.7-flash"]);
const integer=(v,min,max)=>typeof v==="string"&&/^\d+$/.test(v)&&Number.isSafeInteger(+v)&&+v>=min&&+v<=max?+v:null;
export function pilotEnabled(env=process.env){
 return env.VERCEL_ENV==="preview"&&env.AI_ASSISTANT_ENABLED==="true"&&env.AI_PROVIDER==="gemini"&&
 (env.AI_DATA_MODE===undefined||env.AI_DATA_MODE==="synthetic")&&
 [env.AI_LIVE_EMAIL_ENABLED,env.AI_AUTO_SEND_EMAILS,env.AI_AUTO_UPDATE_JOBS,env.AI_BILLING_ALLOWED,env.AI_BACKGROUND_ENABLED].every(v=>v===undefined||v==="false");
}
export function approvedDbName(env=process.env){
 const name=env.AI_ASSISTANT_DB_NAME||env.SOCIAL_CRM_DB_NAME;
 return typeof name==="string"&&/(test|preview)/i.test(name)&&/^[\w-]{1,64}$/.test(name)?name:null;
}
export function configuredDbMatches(env=process.env){
 const name=approvedDbName(env);
 try{
  // Do not establish a new connection to a non-preview database. URI path is mandatory.
  const u=new URL(env.MONGODB_URI);
  return Boolean(name&&["mongodb:","mongodb+srv:"].includes(u.protocol)&&decodeURIComponent(u.pathname)==="/"+name);
 }catch{return false;}
}
export function gatewayConfig(env=process.env){
 if(!pilotEnabled(env)&&!productionLocalEnabled(env))return {mode:"disabled"};
 const model=env.AI_GEMINI_MODEL_FAST,reasoning=env.AI_GEMINI_MODEL_REASONING||model;
 // Verified free-tier attestation is required in addition to the key and explicit caps.
 // Caps are shared across models/users; allocate 40% per environment to leave headroom if preview uses the same project.
 const rpm=integer(env.AI_GEMINI_RPM,1,1000),tpm=integer(env.AI_GEMINI_TPM,1,10000000),rpd=integer(env.AI_GEMINI_RPD,1,100000);
 if(!env.GEMINI_API_KEY||env.AI_GEMINI_FREE_TIER_CONFIRMED!=="true"||!models.has(model)||!models.has(reasoning)||!rpm||!tpm||!rpd)
  return {mode:"mock",reason:"Free-tier confirmation, model IDs and explicit RPM/TPM/RPD caps required for Gemini."};
 return {mode:"gemini",model,reasoning,rpm:Math.max(1,Math.floor(rpm*.4)),tpm:Math.max(1,Math.floor(tpm*.4)),rpd:Math.max(1,Math.floor(rpd*.4))};
}
export function pacificDay(now){
 return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
}
export function sameOrigin(req){
 try{return Boolean(req.headers.get("origin"))&&new URL(req.headers.get("origin")).origin===new URL(req.url).origin;}catch{return false;}
}
export const validId=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
