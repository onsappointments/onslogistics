import test from "node:test";
import assert from "node:assert/strict";
import {syncTargets,normalizeConversation,testMatch} from "../lib/social/dmSync.mjs";
import {normalizeWebhook} from "../lib/social/core.mjs";
const now=Date.now(),created_time=new Date(now-1000).toISOString();
const own={id:"100",is_me:true},customer={id:"101",username:"fixture"};
const incoming={id:"message-1",from:customer,to:{data:[own]},created_time,message:"Test ONS 123"};
const outgoing={id:"message-2",from:own,to:{data:[customer]},created_time,message:"Do not import"};
const target=syncTargets("LDH","instagram")[0];
const env={VERCEL_ENV:"preview",SOCIAL_CRM_IG_LDH_ID:"100"};
const conversation={participants:{data:[own,customer]},messages:{data:[incoming,outgoing]}};
test("API conversation shape imports inbound only and deduplicates against webhook",()=>{
 const rows=normalizeConversation(target,conversation,env,now);
 assert.equal(rows.length,1);assert.equal(rows[0].branch,"LDH");assert.equal(rows[0].senderId,"101");assert.equal(rows[0].accountId,"100");
 assert.equal(rows[0].key,normalizeWebhook({event:"dm_received",profile_username:"default",platform:"instagram",account_id:"100",sender:customer,message:{id:incoming.id,text:incoming.message},created_at:created_time}).key);
 assert(rows[0].replyTimestampVerified);
});
test("reject cross-account, group threads, malformed recipient and invalid timestamp",()=>{
 for(const m of [{...incoming,to:{data:[customer]}},{...incoming,created_time:"bad"},{...incoming,is_unsupported:true}]){
 assert.deepEqual(normalizeConversation(target,{...conversation,messages:{data:[m]}},env,now),[]);
 }
 assert.deepEqual(normalizeConversation(target,conversation,{...env,SOCIAL_CRM_IG_LDH_ID:"200"},now),[]);
 assert.deepEqual(normalizeConversation(target,{...conversation,participants:{data:[own,customer,{id:"102"}]}},env,now),[]);
 assert.deepEqual(normalizeConversation(target,conversation,{VERCEL_ENV:"production"},now),[]);
});
test("preview fallback needs explicit is_me and exact unique recent text",()=>{
 const rows=normalizeConversation(target,conversation,{VERCEL_ENV:"preview"},now);
 assert.equal(rows.length,1);assert.equal(testMatch(rows,incoming.message,now).key,rows[0].key);
 assert.equal(testMatch(rows,"test",now),null);assert.equal(testMatch([...rows,{...rows[0],key:"different"}],incoming.message,now),null);
 assert.equal(testMatch([{...rows[0],occurredAt:new Date(now-86400001)}],incoming.message,now),null);
 assert.deepEqual(normalizeConversation(target,{...conversation,participants:{data:[{id:"100"},customer]}},{VERCEL_ENV:"preview"},now),[]);
});
test("Facebook page ID anchored to selected branch",()=>{
 const page={id:"1473054269235582",is_me:true};
 const c={participants:{data:[page,customer]},messages:{data:[{...incoming,to:{data:[page]}}]}};
 assert.equal(normalizeConversation(syncTargets("DEL","facebook")[0],c,{},now).length,1);
 assert.deepEqual(normalizeConversation(syncTargets("LDH","facebook")[0],c,{},now),[]);
});
