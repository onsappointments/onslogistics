import {socialActor,sameOrigin} from "@/lib/social/access";
import {syncDirectMessages} from "@/lib/social/sync";
export const maxDuration=60;
const respond=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(req){
  try{
    if(!sameOrigin(req))return respond({error:"Invalid origin"},403);
    const actor=await socialActor();
    if(!actor?.isSuper)return respond({error:"Super admin required"},403);
    const preview=process.env.VERCEL_ENV!=="production";
    if(process.env.SOCIAL_CRM_INGEST_ENABLED!=="true")return respond({error:"Ingestion disabled"},503);
    if(!preview&&process.env.SOCIAL_CRM_DM_SYNC_ENABLED!=="true")return respond({error:"Production DM sync disabled"},503);
    if(preview&&process.env.SOCIAL_CRM_REPLY_MOCK!=="true")return respond({error:"Preview test mode is not enabled"},503);
    const {branch,platform,testText}=await req.json();
    if(!actor.branches.includes(branch)||!["instagram","facebook"].includes(platform))return respond({error:"Select a branch and channel"},400);
    if(preview&&(typeof testText!=="string"||!testText.trim()||testText.length>1000))return respond({error:"Enter the exact text of your own test DM."},400);
    if(!preview&&platform==="instagram"&&!process.env[branch==="LDH"?"SOCIAL_CRM_IG_LDH_ID":"SOCIAL_CRM_IG_DEL_ID"])return respond({error:"Instagram account ID not configured"},503);
    return respond({preview,results:await syncDirectMessages({branch,platform,testText,preview})});
  }catch{return respond({error:"Message sync unavailable"},503);}
}
