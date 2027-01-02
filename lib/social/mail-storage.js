import SocialEnquiry from "@/models/SocialEnquiry";
import SocialReply from "@/models/SocialReply";
import Quote from "@/models/Quote";
import {retentionPolicy,retentionFilter,compactUpdate,RETENTION_BATCH,usageLevel} from "./mail-retention.mjs";
const bytes=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0?n:null;
export async function measureMailStorage(db,now=new Date()){
 const policy=retentionPolicy();
 const stats=await db.command({dbStats:1,scale:1,maxTimeMS:5000}).catch(()=>null);
 const collection=async model=>{
  try {
   const docs=await db.collection(model.collection.name).aggregate([{$collStats:{storageStats:{scale:1}}}],{maxTimeMS:5000}).toArray();
   const sum=key=>docs.length&&docs.every(d=>bytes(d.storageStats?.[key])!==null)?docs.reduce((s,d)=>s+d.storageStats[key],0):null;
   return {dataBytes:sum("size"),storageBytes:sum("storageSize"),indexBytes:sum("totalIndexSize"),documents:sum("count")};
  }catch{return null;}
 };
 const logicalOutlook=async model=>{
  try{
   const [result]=await model.collection.aggregate([{$match:{platform:"outlook"}},{$group:{_id:null,bytes:{$sum:{$bsonSize:"$$ROOT"}}}}],{maxTimeMS:5000}).toArray();
   return result?bytes(result.bytes):0;
  }catch{return null;}
 };
 const [enquiries,replies,compacted,inbound,eligible,inboundBytes,replyBytes]=await Promise.all([
  collection(SocialEnquiry),collection(SocialReply),
  SocialEnquiry.countDocuments({platform:"outlook",retentionCompactedAt:{$type:"date"}}).maxTimeMS(5000).catch(()=>null),
  SocialEnquiry.countDocuments({platform:"outlook"}).maxTimeMS(5000).catch(()=>null),
  SocialEnquiry.countDocuments(retentionFilter(policy,now)).maxTimeMS(5000).catch(()=>null),
  logicalOutlook(SocialEnquiry),logicalOutlook(SocialReply)
 ]);
 const dataBytes=bytes(stats?.dataSize),indexBytes=bytes(stats?.indexSize),storageBytes=bytes(stats?.storageSize);
 const logicalBytes=dataBytes!==null&&indexBytes!==null?dataBytes+indexBytes:null;
 return {measuredAt:now,policy,database:{dataBytes,indexBytes,storageBytes,logicalBytes,...usageLevel(logicalBytes,policy.budgetMiB)},socialCollections:{enquiries,replies},outlook:{inbound,compacted,eligible,inboundBytes,replyBytes}};
}
export async function compactOldMail(now=new Date()){
 const policy=retentionPolicy();
 if(!policy.enabled)return {enabled:false,compacted:0};
 const filter=retentionFilter(policy,now);
 const candidates=await SocialEnquiry.find(filter).sort({occurredAt:1,_id:1}).limit(RETENTION_BATCH*4).select("_id").maxTimeMS(10000).lean();
 const ids=candidates.map(r=>r._id);
 if(!ids.length)return {enabled:true,compacted:0};
 // Retain any linked quotation and send evidence, even if status was not persisted.
 const [quotes,replies]=await Promise.all([
  Quote.find({socialEnquiryId:{$in:ids}}).select("socialEnquiryId").maxTimeMS(5000).lean(),
  SocialReply.find({enquiryId:{$in:ids}}).select("enquiryId").maxTimeMS(5000).lean()
 ]);
 const protectedIds=new Set([...quotes.map(q=>q.socialEnquiryId),...replies.map(r=>r.enquiryId)]);
 const safe=ids.filter(id=>!protectedIds.has(id)).slice(0,RETENTION_BATCH);
 if(!safe.length)return {enabled:true,compacted:0,protected:protectedIds.size};
 // Recheck state, lock, owner and age atomically; no delete, no timestamp change.
 const result=await SocialEnquiry.collection.updateMany({...filter,_id:{$in:safe}},compactUpdate(now),{maxTimeMS:10000});
 return {enabled:true,compacted:result.modifiedCount,protected:protectedIds.size};
}
export async function recordMailUsage(db,report,retention){
 const day=report.measuredAt.toISOString().slice(0,10);
 // Fixed-size rolling history, one document per UTC day; no mail contents.
 await db.collection("outlookstorageusage").updateOne({_id:"daily"},{$set:{["days."+day]:{...report,retention}}},{upsert:true});
 const old=await db.collection("outlookstorageusage").findOne({_id:"daily"},{projection:{days:1}});
 const remove=Object.keys(old?.days||{}).sort().reverse().slice(90);
 if(remove.length)await db.collection("outlookstorageusage").updateOne({_id:"daily"},{$unset:Object.fromEntries(remove.map(d=>["days."+d,1]))});
}
export async function mailUsageHistory(db){
 const doc=await db.collection("outlookstorageusage").findOne({_id:"daily"},{projection:{days:1}});
 return Object.entries(doc?.days||{}).sort(([a],[b])=>b.localeCompare(a)).slice(0,14).map(([day,report])=>({day,...report}));
}
