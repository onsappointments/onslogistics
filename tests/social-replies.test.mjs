import test from "node:test";
import assert from "node:assert/strict";
import {threadScope,threadKey,outboundEnabled,mockEnabled,replyOptions,prepareReply,sendPrepared} from "../lib/social/replies.mjs";
const now=Date.now();
const row={_id:"abc",branch:"DEL",profile:"ons-delhi-ncr",platform:"facebook",accountId:"1473054269235582",kind:"message",senderId:"customer",ownerId:"employee",status:"claimed",occurredAt:new Date(now-60000),replyTimestampVerified:true};
const actor={branches:["DEL"],user:{_id:"employee"}};
const live={VERCEL_ENV:"production",SOCIAL_CRM_ENABLED:"true",SOCIAL_CRM_OUTBOUND_ENABLED:"true",UPLOAD_POST_API_KEY:"fixture"};
test("default off, preview cannot send live, mock never enabled on production",()=>{
 assert(!outboundEnabled({}));assert(!outboundEnabled({...live,VERCEL_ENV:"preview"}));
 assert(outboundEnabled(live));assert(!mockEnabled({...live,SOCIAL_CRM_REPLY_MOCK:"true"}));
 assert(mockEnabled({...live,VERCEL_ENV:"preview",SOCIAL_CRM_REPLY_MOCK:"true"}));
});
test("reply requires scoped current owner, valid account, newest message, verified time and 24h",()=>{
 assert.deepEqual(replyOptions(row,row,actor,live,now).modes,["dm"]);
 for(const bad of [{...row,ownerId:"other"},{...row,status:"dismissed"},{...row,accountId:"wrong"},{...row,branch:"LDH"},{...row,replyTimestampVerified:false},{...row,occurredAt:new Date(now-86400000)}]){
 assert.deepEqual(replyOptions(bad,bad,actor,live,now).modes,[]);
 }
 assert.deepEqual(replyOptions(row,{...row,_id:"new"},actor,live,now).modes,[]);
 assert.deepEqual(replyOptions(row,row,{...actor,branches:["LDH"]},live,now).modes,[]);
});
test("thread isolation by branch profile platform account recipient and mode",()=>{
 assert.equal(threadKey(row),threadKey({...row,_id:"later"}));
 assert.notEqual(threadKey(row),threadKey({...row,senderId:"other"}));
 assert.equal(threadScope({...row,accountId:"wrong"}),null);
 const ig={...row,platform:"instagram",accountId:"ig-del"};
 assert.notEqual(threadKey(row),threadKey(ig));
 assert.deepEqual(replyOptions(ig,ig,actor,live,now).modes,[]);
 assert.deepEqual(replyOptions(ig,ig,actor,{...live,SOCIAL_CRM_IG_DEL_ID:"ig-del"},now).modes,["dm"]);
});
test("provider target is derived from stored row; same content idempotency; public vs private",()=>{
 const dm=prepareReply(row,"dm"," Hello ");
 assert.equal(dm.path,"dms/send");assert.deepEqual(dm.body,{platform:"facebook",user:"ons-delhi-ncr",message:"Hello",recipient_id:"customer",page_id:"1473054269235582"});
 assert.equal(dm.key,prepareReply(row,"dm","Hello").key);
 assert.throws(()=>prepareReply(row,"public","Hello"));assert.throws(()=>prepareReply(row,"dm"," "));
 const comment={...row,kind:"comment",externalId:"c1",postId:row.accountId+"_123"};
 assert.deepEqual(replyOptions(comment,comment,actor,live,now).modes,["public"]);
 assert.deepEqual(replyOptions({...comment,postId:"wrong"},comment,actor,live,now).modes,[]);
 assert.equal(prepareReply(comment,"public","Hello").path,"comments/create");
 assert.equal(prepareReply({...comment,platform:"instagram"},"public","Hello").path,"comments/public-reply");
 assert.throws(()=>prepareReply(comment,"dm","Hello"));
});
test("mocked provider: accepted with ID, explicit rejection, ambiguous result and timeout",async()=>{
 const p=prepareReply(row,"dm","Hello");
 let calls=0;
 const r=await sendPrepared(p,"fixture",async(url,opts)=>{
 calls++;assert.equal(url,"https://api.upload-post.com/api/uploadposts/dms/send");
 assert.equal(opts.headers.Authorization,"Apikey fixture");assert.equal(JSON.parse(opts.body).recipient_id,"customer");
 return Response.json({success:true,message_id:"provider-id"});
 });
 assert.deepEqual(r,{state:"sent",externalId:"provider-id"});assert.equal(calls,1);
 assert.deepEqual(await sendPrepared(p,"fixture",async()=>Response.json({success:false},{status:403})),{state:"rejected",providerStatus:403});
 assert.deepEqual(await sendPrepared(p,"fixture",async()=>Response.json({success:true})),{state:"unknown",providerStatus:200});
 assert.deepEqual(await sendPrepared(p,"fixture",async()=>{throw Error("timeout")}),{state:"unknown"});
});
