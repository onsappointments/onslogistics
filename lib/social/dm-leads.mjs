import {threadScope,replyOptions} from "./replies.mjs";
import {PROFILES} from "./core.mjs";
export function dmScope(row){
 return row?.kind==="message"&&["facebook","instagram"].includes(row.platform)?threadScope(row):null;
}
export function dmReplyOptions(anchor,latest,actor,env=process.env,now=Date.now()){
 if(!dmScope(anchor)||!dmScope(latest)||JSON.stringify(dmScope(anchor))!==JSON.stringify(dmScope(latest)))return {modes:[],reason:"Conversation unavailable."};
 return replyOptions({...latest,ownerId:anchor.ownerId,status:anchor.status},latest,actor,env,now);
}
const nonempty=k=>({$and:[{$eq:[{$type:"$"+k},"string"]},{$ne:["$"+k,""]}]});
export const groupDmExpr={$and:[
 {$eq:["$kind","message"]},{$in:["$platform",["instagram","facebook"]]},
 nonempty("accountId"),nonempty("senderId"),
 {$or:Object.entries(PROFILES).map(([profile,p])=>({$and:[{$eq:["$profile",profile]},{$eq:["$branch",p.branch]},{$or:[{$eq:["$platform","instagram"]},{$eq:["$accountId",p.facebook]}]}]}))}
]};
const scopeKey={branch:"$branch",profile:"$profile",platform:"$platform",accountId:"$accountId",kind:"$kind",senderId:"$senderId"};
const quoteEvidence={$or:[{$ne:[{$ifNull:["$quoteId",null]},null]},{$in:["$status",["converting","converted"]]}]};
const rank={$switch:{branches:[
 {case:quoteEvidence,then:4},
 {case:{$eq:["$status","claimed"]},then:3},
 {case:{$ne:[{$ifNull:["$ownerId",null]},null]},then:2},
 {case:{$eq:["$status","dismissed"]},then:1}
],default:0}};
export function leadPipeline(match,registry="socialdmleads",enquiries="socialenquiries"){
 return [
  {$match:match},
  {$set:{_dmGroup:{$cond:[groupDmExpr,scopeKey,{individual:"$_id"}]},_leadRank:rank}},
  {$group:{_id:"$_dmGroup",latest:{$topN:{n:1,sortBy:{occurredAt:-1,_id:-1},output:"$$ROOT"}},fallback:{$topN:{n:1,sortBy:{_leadRank:-1,occurredAt:1,_id:1},output:"$$ROOT"}},owners:{$addToSet:{$ifNull:["$ownerId",null]}},quoteCount:{$sum:{$cond:[quoteEvidence,1,0]}},messageCount:{$sum:1}}},
  {$set:{latest:{$arrayElemAt:["$latest",0]},fallback:{$arrayElemAt:["$fallback",0]}}},
  {$lookup:{from:registry,localField:"_id",foreignField:"_id",as:"registration"}},
  {$set:{registration:{$cond:[{$gt:[{$size:"$registration"},0]},{$arrayElemAt:["$registration",0]},null]},isDm:{$eq:["$_id.kind","message"]}}},
  {$set:{anchorId:{$ifNull:["$registration.anchorId","$fallback._id"]},legacyConflict:{$and:["$isDm",{$or:[{$gt:[{$size:{$setDifference:["$owners",[null]]}},1]},{$gt:["$quoteCount",1]}]}]}}},
  {$lookup:{from:enquiries,localField:"anchorId",foreignField:"_id",as:"resolvedAnchor"}},
  {$set:{resolvedAnchor:{$cond:[{$gt:[{$size:"$resolvedAnchor"},0]},{$arrayElemAt:["$resolvedAnchor",0]},null]}}},
  {$set:{resolvedAnchor:{$cond:[{$or:[{$not:["$isDm"]},{$eq:["$_id",{branch:"$resolvedAnchor.branch",profile:"$resolvedAnchor.profile",platform:"$resolvedAnchor.platform",accountId:"$resolvedAnchor.accountId",kind:"$resolvedAnchor.kind",senderId:"$resolvedAnchor.senderId"}]}]},"$resolvedAnchor",null]}}},
  {$set:{anchor:{$ifNull:["$resolvedAnchor","$fallback"]},conflict:{$or:[{$ifNull:["$registration.conflict","$legacyConflict"]},{$and:[{$ne:[{$ifNull:["$registration.anchorId",null]},null]},{$eq:[{$ifNull:["$resolvedAnchor",null]},null]}]}]}}},
  {$project:{_id:1,anchor:1,latest:1,messageCount:1,isDm:1,conflict:1,registered:{$ne:[{$ifNull:["$registration.anchorId",null]},null]}}}
 ];
}
export function displayLead(group){
 const {anchor,latest,isDm,conflict,messageCount}=group;
 // Do not leak the aggregation's intermediate fields.
 const {_dmGroup,_leadRank,...row}=anchor;
 if(!isDm)return row;
 return {...row,senderName:latest.senderName||row.senderName,occurredAt:latest.occurredAt,content:latest.content,hasAttachment:latest.hasAttachment,isDmLead:true,leadConflict:!!conflict,messageCount};
}
export function queueFilter(queue,userId){
 if(queue==="all")return {};
 if(queue==="mine")return {"anchor.ownerId":userId};
 if(queue==="unassigned")return {"anchor.ownerId":null};
 return {$or:[{"anchor.ownerId":null},{"anchor.ownerId":userId}]};
}
