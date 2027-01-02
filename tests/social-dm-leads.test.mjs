import test from "node:test";
import assert from "node:assert/strict";
import {dmScope,dmReplyOptions,leadPipeline,displayLead,queueFilter} from "../lib/social/dm-leads.mjs";
const at=new Date("2027-01-02T10:00:00Z");const actor={user:{_id:"employee"},branches:["LDH","DEL"]};
const env={VERCEL_ENV:"preview",SOCIAL_CRM_ENABLED:"true",SOCIAL_CRM_REPLY_MOCK:"true"};
const base={_id:"first",profile:"default",branch:"LDH",platform:"instagram",kind:"message",accountId:"main-ig",senderId:"client",senderName:"Customer",occurredAt:at,replyTimestampVerified:true,status:"claimed",ownerId:"employee",ownerName:"Sales employee",content:"Old DM"};
test("thread keys include branch, business profile, platform, account and customer; Outlook/comments remain individual",()=>{
 assert.deepEqual(dmScope(base),dmScope({...base,_id:"second",content:"New DM"}));
 assert.notDeepEqual(dmScope(base),dmScope({...base,accountId:"other-business"}));
 assert.notDeepEqual(dmScope(base),dmScope({...base,profile:"ons-delhi-ncr",branch:"DEL",accountId:"delhi-ig"}));
 assert.notDeepEqual(dmScope(base),dmScope({...base,platform:"facebook",accountId:"103442252201452"}));
 for(const row of [{...base,kind:"comment"},{...base,platform:"outlook"},{...base,senderId:""},{...base,platform:"facebook",accountId:"wrong"},{...base,branch:"DEL"}])assert.equal(dmScope(row),null);
});
test("claimed conversation lets owner reply using latest inbound DM without claiming again",()=>{
 const latest={...base,_id:"next",status:"new",ownerId:null,occurredAt:new Date(at.getTime()+5000)};
 assert.deepEqual(dmReplyOptions(base,latest,actor,env,at.getTime()+6000).modes,["dm"]);
 assert.deepEqual(dmReplyOptions({...base,status:"converted"},latest,actor,env,at.getTime()+6000).modes,["dm"]);
 assert.deepEqual(dmReplyOptions(base,latest,{...actor,user:{_id:"other"}},env,at.getTime()+6000).modes,[]);
 assert.deepEqual(dmReplyOptions(base,{...latest,senderId:"different"},actor,env,at.getTime()+6000).modes,[]);
 assert.deepEqual(dmReplyOptions(base,latest,actor,env,at.getTime()+86406000).modes,[]);
 assert.deepEqual(dmReplyOptions(base,{...latest,replyTimestampVerified:false},actor,env,at.getTime()+6000).modes,[]);
});
test("lead display uses stable anchor ID and assignment with most recent message, keeps quote evidence",()=>{
 const group={anchor:{...base,quoteId:"q",status:"converted"},latest:{...base,_id:"recent",ownerId:null,status:"new",content:"Latest",occurredAt:new Date(at.getTime()+1000)},isDm:true,conflict:false,messageCount:3};
 const row=displayLead(group);
 assert.equal(row._id,"first");assert.equal(row.ownerId,"employee");assert.equal(row.quoteId,"q");assert.equal(row.status,"converted");assert.equal(row.content,"Latest");assert.equal(row.messageCount,3);assert.equal(row.leadConflict,false);
 assert.equal(displayLead({...group,conflict:true}).leadConflict,true);
 assert.equal(displayLead({...group,isDm:false}).content,"Old DM");
});
test("queue hides leads assigned to another employee by default; explicit all remains available",()=>{
 assert.deepEqual(queueFilter("work","employee"),{$or:[{"anchor.ownerId":null},{"anchor.ownerId":"employee"}]});
 assert.deepEqual(queueFilter("unassigned","employee"),{"anchor.ownerId":null});
 assert.deepEqual(queueFilter("mine","employee"),{"anchor.ownerId":"employee"});
 assert.deepEqual(queueFilter("all","employee"),{});
});
test("grouping happens before status/owner filters, resolves locked stable anchor, and sorts latest independently",()=>{
 const pipeline=leadPipeline({branch:"LDH"});
 assert.deepEqual(pipeline[0],{$match:{branch:"LDH"}});
 const group=pipeline.find(s=>s.$group).$group;
 assert.deepEqual(group.latest.$topN.sortBy,{occurredAt:-1,_id:-1});
 assert.deepEqual(group.fallback.$topN.sortBy,{_leadRank:-1,occurredAt:1,_id:1});
 const lookup=pipeline.find(s=>s.$lookup).$lookup;
 assert.equal(lookup.from,"socialdmleads");assert.equal(lookup.localField,"_id");assert.equal(lookup.foreignField,"_id");
 assert.equal(pipeline.at(-1).$project.conflict,1);
});
