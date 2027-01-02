import test from "node:test";
import assert from "node:assert/strict";
import {productionLocalEnabled,liveMailboxFilter,prioritizeMail,templateIds,templatePrompts} from "../lib/ai/live.mjs";
import {gatewayConfig,pilotEnabled} from "../lib/ai/config.mjs";
import {runSynthetic} from "../lib/ai/gemini.mjs";
import {providerInput} from "../lib/ai/fixtures.mjs";
const env={VERCEL_ENV:"production",AI_ASSISTANT_ENABLED:"true",AI_PROVIDER:"gemini",AI_PRODUCTION_LOCAL_ENABLED:"true",SOCIAL_CRM_ENABLED:"true",OUTLOOK_CRM_ENABLED:"true",GEMINI_API_KEY:"fake",AI_GEMINI_FREE_TIER_CONFIRMED:"true",AI_GEMINI_MODEL_FAST:"gemini-3.5-flash-lite",AI_GEMINI_RPM:"15",AI_GEMINI_TPM:"250000",AI_GEMINI_RPD:"500"};
test("production requires explicit local flag and enabled mail, never enables synthetic pilot",()=>{
 assert.equal(productionLocalEnabled(env),true);assert.equal(pilotEnabled(env),false);
 for(const k of ["AI_ASSISTANT_ENABLED","AI_PRODUCTION_LOCAL_ENABLED","SOCIAL_CRM_ENABLED","OUTLOOK_CRM_ENABLED"])assert.equal(productionLocalEnabled({...env,[k]:"false"}),false);
 for(const k of ["AI_LIVE_EMAIL_ENABLED","AI_AUTO_SEND_EMAILS","AI_AUTO_UPDATE_JOBS","AI_BILLING_ALLOWED","AI_BACKGROUND_ENABLED"])assert.equal(productionLocalEnabled({...env,[k]:"true"}),false);
 assert.equal(gatewayConfig({...env,AI_PRODUCTION_LOCAL_ENABLED:"false"}).mode,"disabled");
 assert.equal(gatewayConfig(env).rpd,200);assert.equal(gatewayConfig(env).rpm,6);
});
test("mail query must use exact granted mailbox and assignee scopes",()=>{
 const filter=liveMailboxFilter([{branch:"LDH",profile:"outlook:ldh",address:"fiction@example.invalid"}],"admin-a");
 assert.deepEqual(filter, {platform:"outlook",kind:"message",status:{$in:["new","claimed"]},$and:[{$or:[{branch:"LDH",profile:"outlook:ldh",accountId:"fiction@example.invalid"}]},{$or:[{ownerId:null},{ownerId:"admin-a"}]}]});
 assert.throws(()=>liveMailboxFilter([],"admin-a"));assert.throws(()=>liveMailboxFilter([{}],null));
});
test("local heuristic does not include email bodies or attachment contents",()=>{
 const now=Date.now(),row={_id:"fake",subject:"Urgent cargo hold",accountId:"test@example.invalid",occurredAt:new Date(now),content:"fictional private body",hasAttachment:true};
 const urgent=prioritizeMail(row,now);assert.equal(urgent.priority,"P1");assert.equal(urgent.reminder,true);
 assert.ok(!JSON.stringify(urgent).includes(row.content));assert.equal(prioritizeMail({...row,subject:"Packing list",occurredAt:new Date(now-7200000)},now).priority,"P2");
 assert.equal(prioritizeMail({...row,subject:"Newsletter",hasAttachment:false},now).priority,"P4");
});
test("production adapter blocks all non-template operations before fetching",async()=>{
 for(const operation of ["analyze","chat","extract","reply"])await assert.rejects(runSynthetic({operation,id:"freight",env,fetcher:()=>assert.fail("network")}),{status:403});
 assert.throws(()=>providerInput("template","confidential message"));
});
test("Gemini production request contains only fixed generic prompt, never actor or mail",async()=>{
 for(const id of templateIds){
  const result=await runSynthetic({operation:"template",id,user:"private-actor",env,collection:{findOne:async()=>null,insertOne:async()=>({})},fetcher:async(url,options)=>{
   assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent");
   const payload=JSON.parse(options.body);
   assert.equal(payload.contents[0].parts[0].text,templatePrompts[id]);assert.ok(!options.body.includes("private-actor"));assert.ok(!options.body.includes("fake"));
   return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:'{"text":"Thank you for your email."}'}]}}]});
  }});
  assert.equal(result.mode,"gemini");
 }
});
