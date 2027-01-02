export const PREVIEW_CHARS=512;
export const RETENTION_BATCH=250;
const integer=(value,min,max,fallback)=>{const n=Number(value);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:fallback;};
export function retentionPolicy(env=process.env){
 const validDays=env.OUTLOOK_CRM_RETENTION_DAYS===undefined||integer(env.OUTLOOK_CRM_RETENTION_DAYS,30,3650,null)!==null;
 return {enabled:validDays&&env.VERCEL_ENV==="production"&&env.OUTLOOK_CRM_ENABLED==="true"&&env.OUTLOOK_CRM_RETENTION_ENABLED==="true",days:integer(env.OUTLOOK_CRM_RETENTION_DAYS,30,3650,90),budgetMiB:integer(env.OUTLOOK_CRM_DB_BUDGET_MIB,1,10000000,null)};
}
export function retentionFilter(policy,now=new Date()){
 return {platform:"outlook",status:{$in:["new","dismissed"]},ownerId:null,quoteId:null,replyLock:{$in:[null,""]},occurredAt:{$lt:new Date(now.getTime()-policy.days*86400000)},retentionCompactedAt:null,content:{$type:"string",$regex:"[\\s\\S]{513}"}};
}
export function compactUpdate(now=new Date()){
 return [{$set:{content:{$substrCP:["$content",0,PREVIEW_CHARS]},bodyTruncated:true,retentionCompactedAt:now}}];
}
export function historyRange(from,to,now=new Date()){
 const day=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!day(from)||!day(to))throw Error("Choose valid start and end dates.");
 const start=new Date(from+"T00:00:00.000Z"),end=new Date(to+"T00:00:00.000Z");
 if(end<start||end-start>30*86400000||end.toISOString().slice(0,10)>now.toISOString().slice(0,10))throw Error("Choose up to 31 days, ending today or earlier.");
 return {start:start.toISOString(),end:new Date(end.getTime()+86400000).toISOString()};
}
export function previewRow(row){return {...row,content:Array.from(row.content||"").slice(0,PREVIEW_CHARS).join(""),bodyTruncated:true};}
export function usageLevel(bytes,budgetMiB){
 if(!Number.isFinite(bytes)||!budgetMiB)return {percent:null,level:"unconfigured"};
 const percent=Math.round(bytes/(budgetMiB*1048576)*1000)/10;return {percent,level:percent>=90?"critical":percent>=75?"warning":"normal"};
}
