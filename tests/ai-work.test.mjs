import test from "node:test";
import assert from "node:assert/strict";
import {buildWork,workScope,currentText,explicitDue,applyDecision,decisionFor,localDraft} from "../lib/ai/work.mjs";
const now=Date.parse("2027-01-02T06:00:00Z"),user="admin-a";
const row=(id,content,at=now,over={})=>({_id:id,branch:"LDH",profile:"outlook:ldh",accountId:"fiction@example.invalid",platform:"outlook",kind:"message",conversationId:"thread-a",subject:"Fictional shipment",content,occurredAt:new Date(at),ownerId:user,...over});
const reply=(id,content,at=now+1000,over={})=>({_id:id,branch:"LDH",profile:"outlook:ldh",accountId:"fiction@example.invalid",conversationId:"thread-a",ownerId:user,mode:"email",state:"sent",content,createdAt:new Date(at),...over});
test("extract specific tasks and evidence; ignore newsletter and routine acknowledgements",()=>{
 const tasks=buildWork([row("a","Please send revised invoice and packing list by tomorrow 2 pm. Job no. DEMO-123."),row("b","Thanks for the update.",now,{conversationId:"thanks"}),row("c","Please quote now",now,{subject:"Newsletter",conversationId:"newsletter"})],[],user,now);
 assert.equal(tasks.length,2);
 assert.deepEqual(tasks.map(t=>t.target).sort(),["packing list","revised invoice"]);
 assert.equal(tasks[0].deadline,Date.parse("2027-01-03T14:00:00+05:30"));
 assert.equal(tasks[0].priority,"P2");assert.deepEqual(tasks[0].refs,["DEMO-123"]);
 assert.ok(tasks.every(t=>t.evidence.includes("Please send")));
});
test("repeat messages collapse by exact mailbox and thread, new evidence changes revision",()=>{
 const first=row("a","Please send packing list.");
 const before=buildWork([first],[],user,now)[0];
 const after=buildWork([first,row("b","Kindly send packing list urgently.",now+1000)],[],user,now);
 assert.equal(after.length,1);assert.equal(after[0].id,before.id);assert.notEqual(after[0].revision,before.revision);
 const cross=buildWork([first,row("c","Please send packing list.",now,{branch:"DEL",profile:"outlook:del",accountId:"other@example.invalid"})],[],user,now);
 assert.equal(cross.length,2);assert.notEqual(cross[0].id,cross[1].id);
});
test("confirmed outgoing request becomes waiting; new response requires review, not auto closure",()=>{
 const initial=row("a","Please send packing list.");
 const sent=reply("b","Please share the packing list.");
 const waiting=buildWork([initial],[sent],user,now+2000)[0];
 assert.equal(waiting.suggested,"waiting");assert.ok(waiting.reminderAt>now+24*3600000);
 const response=row("c","Please find attached the packing list.",now+3000);
 const review=buildWork([initial,response],[sent],user,now+4000)[0];
 assert.equal(review.suggested,"review");assert.notEqual(review.revision,waiting.revision);
 assert.equal(buildWork([initial],[{...sent,state:"unknown"}],user,now)[0].suggested,"open");
});
test("exclude other owners, other mailbox replies, simulated or failed replies; exact query scope",()=>{
 assert.equal(buildWork([row("a","Please send the invoice.",now,{ownerId:"other"})],[],user,now).length,0);
 const a=row("a","Please send invoice.");
 for(const r of [reply("b","Please send invoice.",now+1000,{accountId:"other@example.invalid"}),reply("b","Please send invoice.",now+1000,{ownerId:"other"}),reply("b","Please send invoice.",now+1000,{mock:true})])assert.equal(buildWork([a],[r],user,now)[0].suggested,"open");
 assert.deepEqual(workScope([{branch:"LDH",profile:"outlook:ldh",address:"fiction@example.invalid"}],user).$and,[{$or:[{branch:"LDH",profile:"outlook:ldh",accountId:"fiction@example.invalid"}]},{$or:[{ownerId:null},{ownerId:user}]}]);
 assert.throws(()=>workScope([],user));
});
test("quoted history ignored; incomplete body subject fallback is flagged",()=>{
 assert.equal(currentText("Thanks.\n-----Original Message-----\nPlease send invoice"),"Thanks.");
 assert.equal(buildWork([row("a","Thanks.\nFrom: Sender\nPlease send invoice")],[],user,now).length,0);
 const t=buildWork([row("b","",now,{subject:"Please send packing list",bodyTruncated:true})],[],user,now)[0];assert.equal(t.limited,true);
});
test("deadline parsing is explicit, calendar checked, no ambiguous timezone",()=>{
 assert.equal(explicitDue("Please send by 2027-02-30",now),null);
 assert.equal(explicitDue("Please send by tomorrow 2 pm UTC",now),null);
 assert.equal(explicitDue("Please send by tomorrow",now).dayOnly,true);
 assert.equal(explicitDue("Please send soon",now),null);
 assert.equal(explicitDue("Please send by today 3 pm",now).at,Date.parse("2027-01-02T15:00:00+05:30"));
});
test("persistent decision is versioned and survives irrelevant mail; new request reopens",()=>{
 const original=row("a","Please send invoice.");
 const t=buildWork([original],[],user,now)[0];
 const d=decisionFor(t,null,"done",now);assert.equal(d.version,1);assert.equal(applyDecision(t,d,now).state,"done");
 const noise=buildWork([original,row("b","Thank you.",now+1000)],[],user,now)[0];assert.equal(applyDecision(noise,d,now).state,"done");
 const updated=buildWork([original,row("c","Please send invoice urgently.",now+2000)],[],user,now)[0];assert.equal(applyDecision(updated,d,now).state,"open");assert.equal(applyDecision(updated,d,now).changed,true);
 const s=decisionFor(t,d,"snooze",now);assert.equal(s.version,2);assert.equal(applyDecision(t,s,now).state,"snoozed");assert.equal(applyDecision(t,s,now+3600001).state,"open");
});
test("local reply mentions extracted document and reference without inventing price or completion",()=>{
 const t=buildWork([row("a","Please share packing list. Job no. DEMO-123.")],[],user,now)[0];
 const draft=localDraft(applyDecision(t,null,now));
 assert.ok(draft.includes("packing list"));assert.ok(draft.includes("DEMO-123"));assert.ok(!draft.includes("attached"));
});
test("outbound commitment remains an action rather than waiting",()=>{
 const t=buildWork([row("a","Please quote freight.")],[reply("b","We will share the quotation by tomorrow.")],user,now)[0];
 assert.equal(t.suggested,"open");assert.ok(t.reason.includes("commitment"));
});
test("only unique exact references match; ordinary admins restricted to own jobs",async()=>{
 const {jobScope,matchJob}=await import("../lib/ai/work.mjs");
 const user={_id:"a",role:"admin",adminType:"employee"};
 const q=jobScope(["DEMO-123"],user);
 assert.deepEqual(q.$and[1],{$or:[{assignedTo:"a"},{createdBy:"a"}]});
 assert.throws(()=>jobScope(["DEMO-123"],{...user,role:"client"}));
 const job={_id:"job1",jobNumber:"DEMO-123",status:"active"};
 assert.equal(matchJob(["DEMO-123"],[job]).id,"job1");
 assert.equal(matchJob(["DEMO"],[job]),null);
 assert.equal(matchJob(["DEMO-123"],[job,{...job,_id:"job2"}]),null);
});
test("Gemini checklist uses fixed topic prompt, refuses private input and contains no task evidence",async()=>{
 const {providerInput}=await import("../lib/ai/fixtures.mjs");
 const {checklistPrompt}=await import("../lib/ai/live.mjs");
 const {runSynthetic}=await import("../lib/ai/gemini.mjs");
 assert.throws(()=>providerInput("checklist","secret email"));
 const env={VERCEL_ENV:"production",AI_ASSISTANT_ENABLED:"true",AI_PROVIDER:"gemini",AI_PRODUCTION_LOCAL_ENABLED:"true",SOCIAL_CRM_ENABLED:"true",OUTLOOK_CRM_ENABLED:"true",GEMINI_API_KEY:"fake",AI_GEMINI_FREE_TIER_CONFIRMED:"true",AI_GEMINI_MODEL_FAST:"gemini-3.5-flash-lite",AI_GEMINI_RPM:"15",AI_GEMINI_TPM:"250000",AI_GEMINI_RPD:"500"};
 const r=await runSynthetic({operation:"checklist",id:"documents",user:"private-admin",env,collection:{findOne:async()=>null,insertOne:async()=>({})},fetcher:async(url,options)=>{
  assert.equal(JSON.parse(options.body).contents[0].parts[0].text,checklistPrompt("documents"));
  assert.ok(!options.body.includes("private-admin"));
  return Response.json({candidates:[{finishReason:"STOP",content:{parts:[{text:'{"text":"Check which document is outstanding."}'}]}}]});
 }});
 assert.equal(r.mode,"gemini");
});
test("preview uses fictional sources and exposes actionable, waiting and review tasks",async()=>{
 const {workDemo}=await import("../lib/ai/work-demo.mjs");
 const {rows,replies}=workDemo(user,now);
 assert.ok(rows.every(r=>r.accountId==="demo@example.invalid"));
 const tasks=buildWork(rows,replies,user,now);
 assert.ok(tasks.some(t=>t.priority==="P1"));
 assert.ok(tasks.some(t=>t.suggested==="waiting"));
 assert.ok(tasks.some(t=>t.suggested==="review"));
 assert.ok(tasks.every(t=>!t.subject.includes("newsletter")));
 assert.equal(buildWork([row("a","No action required. Do not send the invoice.")],[],user,now).length,0);
});
