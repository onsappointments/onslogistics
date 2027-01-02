import test from "node:test";
import assert from "node:assert/strict";
import {pilotEnabled,approvedDbName,configuredDbMatches,gatewayConfig,pacificDay,sameOrigin} from "../lib/ai/config.mjs";
import {fixtures,mockResult,providerInput,validateAnalysis,validateExtraction} from "../lib/ai/fixtures.mjs";
import {nextReservation,reserveQuota} from "../lib/ai/quota.mjs";
import {runSynthetic} from "../lib/ai/gemini.mjs";
import {isMockOutlookFixture} from "../lib/ai/outlook-fixture.mjs";
import {normalizeMail} from "../lib/social/outlook.mjs";
import {buildTasks,updateTask,reminders} from "../lib/ai/tasks.mjs";
const env={VERCEL_ENV:"preview",AI_ASSISTANT_ENABLED:"true",AI_PROVIDER:"gemini",AI_ASSISTANT_DB_NAME:"ons_test"};
const live={...env,GEMINI_API_KEY:"fake",AI_GEMINI_FREE_TIER_CONFIRMED:"true",AI_GEMINI_MODEL_FAST:"gemini-2.5-flash-lite",AI_GEMINI_RPM:"10",AI_GEMINI_TPM:"100000",AI_GEMINI_RPD:"100"};
test("preview gates deny production, live mail, background, auto updates and billing",()=>{
 assert.equal(pilotEnabled(env),true);
 for(const k of ["AI_LIVE_EMAIL_ENABLED","AI_AUTO_SEND_EMAILS","AI_AUTO_UPDATE_JOBS","AI_BILLING_ALLOWED","AI_BACKGROUND_ENABLED"])assert.equal(pilotEnabled({...env,[k]:"true"}),false);
 assert.equal(pilotEnabled({...env,VERCEL_ENV:"production"}),false);assert.equal(pilotEnabled({...env,AI_DATA_MODE:"real"}),false);
 assert.equal(approvedDbName({...env,AI_ASSISTANT_DB_NAME:"ons_prod"}),null);
 assert.equal(approvedDbName(env),"ons_test");
 assert.equal(configuredDbMatches({...env,MONGODB_URI:"mongodb+srv://example.invalid/ons_test?retryWrites=true"}),true);
 assert.equal(configuredDbMatches({...env,MONGODB_URI:"mongodb+srv://example.invalid/ons_prod"}),false);
 assert.equal(configuredDbMatches({...env,MONGODB_URI:"mongodb+srv://example.invalid/"}),false);
});
test("key alone never enables provider; only explicit confirmation, safe models and caps do",()=>{
 assert.equal(gatewayConfig({...env,GEMINI_API_KEY:"fake"}).mode,"mock");
 assert.equal(gatewayConfig(live).mode,"gemini");
 assert.equal(gatewayConfig(live).rpd,80);
 assert.equal(gatewayConfig({...live,AI_GEMINI_MODEL_FAST:"https://evil.test"}).mode,"mock");
 assert.equal(gatewayConfig({...live,AI_GEMINI_RPD:"0"}).mode,"mock");
});
test("deny absent or mismatched mutation origin",()=>{
 assert.equal(sameOrigin(new Request("https://ons.test/api",{headers:{origin:"https://ons.test"}})),true);
 for(const origin of ["https://other.test","null",""])assert.equal(sameOrigin(new Request("https://ons.test/api",{headers:{origin}})),false);
});
test("fixed input refuses arbitrary chat text and profile contents",()=>{
 assert.throws(()=>providerInput("chat","private text"));
 assert.throws(()=>providerInput("reply","freight","secret user data"));
 assert.throws(()=>providerInput("reply","../../private","professional"));
 assert.ok(providerInput("chat","priorities").prompt.includes("invented emails"));
});
test("evidence checked exactly; malformed and duplicate analysis rejected; wrong action held",()=>{
 const good=mockResult("analyze");assert.equal(validateAnalysis(good).length,4);
 for(const change of [{...good.items[0],evidence:"made up"},{...good.items[0],unknown:true},good.items[1]])assert.throws(()=>validateAnalysis({items:[change,...good.items.slice(1)]}));
 assert.equal(validateAnalysis({items:[{...good.items[0],action:"none"},...good.items.slice(1)]})[0].needsReview,true);
});
test("document fields validated with exact synthetic job and booking, no hidden fields",()=>{
 const good=mockResult("extract");assert.equal(validateExtraction(good).matched,true);
 assert.equal(validateExtraction({...good,bookingNumber:"different"}).matched,false);
 assert.equal(validateExtraction({...good,invoiceNumber:"incorrect"}).needsReview,true);
 assert.throws(()=>validateExtraction({...good,assessableValue:"1000"}));
});
test("stable tasks, completion, stale version, snooze and reminder suppression",()=>{
 const now=Date.now(),a=validateAnalysis(mockResult("analyze")),t=buildTasks(a,[],now);
 assert.equal(t.length,3);assert.deepEqual(buildTasks(a,t,now+10000),t);
 assert.equal(reminders(t,true,now).length,1);
 const snoozed=updateTask(t,"cutoff","snooze",0,now);assert.equal(reminders(snoozed,true,now).length,0);
 assert.equal(updateTask(snoozed,"cutoff","complete",0,now),null);
 const done=updateTask(snoozed,"cutoff","complete",1,now);assert.equal(reminders(done,true,now).length,0);
 assert.deepEqual(buildTasks(a,done,now),done);assert.equal(reminders(t,false,now).length,0);
});
test("Pacific calendar vs UTC and rolling caps",()=>{
 const now=Date.parse("2027-01-02T07:59:59Z"),cfg={rpd:2,rpm:3,tpm:100};
 assert.notEqual(pacificDay(now),pacificDay(now+1000));
 const first=nextReservation(null,cfg,"a",now,30);assert.ok(first);
 assert.equal(nextReservation(first,cfg,"a",now,80),null);
 const second=nextReservation(first,cfg,"b",now,30);assert.equal(nextReservation(second,cfg,"c",now,10),null);
 assert.ok(nextReservation(second,cfg,"c",now+1000,10));
});
function memoryCollection(){
 let row=null;
 return {async findOne(){return row?structuredClone(row):null;},async insertOne(v){if(row)throw Object.assign(Error("duplicate"),{code:11000});row=structuredClone(v);return {insertedId:v._id};},async updateOne(filter,change){if(row?.version!==filter.version)return {modifiedCount:0};row={...row,...structuredClone(change.$set)};return {modifiedCount:1};}};
}
test("atomic reservation admits no extra call on concurrent CAS",async()=>{
 const c=memoryCollection(),cfg={rpd:2,rpm:2,tpm:100};
 const values=await Promise.all(Array.from({length:10},(_,i)=>reserveQuota(c,cfg,"u"+i,10,100000)));
 assert.equal(values.filter(Boolean).length,2);
});
test("mock API returns no network calls or quota writes",async()=>{
 const result=await runSynthetic({operation:"analyze",user:"private-user-id",env,fetcher:()=>assert.fail("network"),collection:null});
 assert.equal(result.mode,"mock");assert.equal(result.result.length,fixtures.length);
});
test("Gemini adapter sends only synthetic prompt to fixed endpoint, never actor/key in body",async()=>{
 const r=await runSynthetic({operation:"reply",id:"freight",tone:"professional",user:"private-user-id",collection:memoryCollection(),env:live,fetcher:async(url,options)=>{
  assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent");
  assert.equal(options.headers["x-goog-api-key"],"fake");assert.equal(options.redirect,"error");assert.ok(!options.body.includes("private-user-id"));assert.ok(options.body.includes(fixtures[1].body));
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify({text:"Thank you for the enquiry."})}]}}]});
 }});
 assert.equal(r.mode,"gemini");
});
test("Gemini 429 or invalid output fail closed, no automatic fallback",async()=>{
 for(const [res,status] of [[new Response("",{status:429}),429],[Response.json({candidates:[{finishReason:"MAX_TOKENS"}]}),422]]){
  let calls=0;
  await assert.rejects(runSynthetic({operation:"reply",id:"freight",tone:"professional",user:"user",collection:memoryCollection(),env:live,fetcher:async()=>{calls++;return res;}}),{status});assert.equal(calls,1);
 }
});

test("Outlook fixture gate rejects altered or cross-mailbox sources",()=>{
 const row=normalizeMail({branch:"LDH",profile:"outlook:ldh",address:"demo@example.invalid"},{id:"demo-inbound-1",conversationId:"demo-thread-1",subject:"Test freight quotation enquiry",from:{emailAddress:{address:"customer@example.invalid",name:"Demo customer"}},receivedDateTime:new Date().toISOString(),body:{contentType:"text",content:fixtures[1].body}});
 assert.equal(isMockOutlookFixture(row),true);
 for(const change of [{content:"private data"},{accountId:"real@onslog.com"},{branch:"DEL"},{_id:"fake"},{bodyTruncated:true},{hasAttachment:true}])assert.equal(isMockOutlookFixture({...row,...change}),false);
});
