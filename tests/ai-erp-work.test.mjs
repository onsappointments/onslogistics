import test from "node:test";
import assert from "node:assert/strict";
import {jobVisibility,quoteVisibility,canSeeTechnical,buildJobWork,buildQuoteWork,enrichEmailTasks,rankDaily} from "../lib/ai/erp-work.mjs";
import {erpDemo} from "../lib/ai/erp-demo.mjs";
import {applyDecision,decisionFor} from "../lib/ai/work.mjs";
const user={_id:"admin-a",role:"admin",adminType:"sales"},superAdmin={...user,adminType:"super_admin"};
const now=Date.parse("2027-01-02T06:00:00Z"),old=new Date(now-3*86400000),fresh=new Date(now);
const id=n=>n.toString(16).padStart(24,"0");
const job=(o={})=>({_id:id(1),jobId:"DEMO-001",company:"Fictional company",status:"active",assignedTo:user._id,createdBy:user._id,createdAt:old,updatedAt:old,stage:"Documentation",documents:[],...o});
const quote=(o={})=>({_id:id(2),quoteNo:"DEMO-Q-001",source:"CLIENT",status:"pending",assignedTo:user._id,createdAt:old,updatedAt:old,...o});
const tech=(o={})=>({_id:id(3),status:"sent_to_client",createdAt:old,updatedAt:old,grandTotalINR:1,quoteValidity:{type:"DATE",validTill:new Date(now+3600000)},...o});
test("ERP access requires a current admin; ordinary job visibility is assigned or created",()=>{
 assert.deepEqual(jobVisibility(user),{$or:[{assignedTo:user._id},{createdBy:user._id}]});
 assert.deepEqual(jobVisibility(superAdmin),{});
 assert.throws(()=>jobVisibility({...user,role:"client"}));
 assert.equal(buildJobWork([job({assignedTo:"other",createdBy:"other"})],user,now).length,0);
 assert.equal(buildJobWork([job({status:"completed"})],user,now).length,0);
});
test("quote access is source/owner scoped and revoked mailbox cannot be inferred from branch",()=>{
 const scope=quoteVisibility(user,[{branch:"LDH",address:"demo@example.invalid"}],["DEL"]);
 assert.deepEqual(scope.$and[1],{$or:[{assignedTo:user._id},{source:"CLIENT",assignedTo:null}]});
 const social=scope.$and[2].$or.at(-1).$and;
 assert.deepEqual(social[0],{assignedTo:user._id});
 assert.deepEqual(social[1].$or.at(-1),{socialPlatform:"outlook",socialMailbox:"demo@example.invalid",socialBranch:"LDH"});
 assert.ok(!JSON.stringify(quoteVisibility(user,[],["LDH"])).includes("demo@example.invalid"));
 assert.equal(canSeeTechnical(quote({assignedTo:null}),user),false);
 assert.equal(canSeeTechnical(quote({assignedTo:"other"}),superAdmin),true);
 assert.throws(()=>quoteVisibility({...user,role:"client"}));
});
test("new jobs yield initiation; super admin sees unassigned job allocation",()=>{
 const tasks=buildJobWork([job({status:"new",assignedTo:null})],superAdmin,now);
 assert.equal(tasks.length,2);assert.ok(tasks.some(t=>t.title.includes("Assign")));assert.ok(tasks.some(t=>t.title.includes("initiate")));
 assert.ok(tasks.every(t=>t.record.href.endsWith(id(1))));
});
test("missing and uploaded/unconfirmed docs are different tasks; confirmed docs and duplicates excluded",()=>{
 const tasks=buildJobWork([job({documents:[{name:"Packing List",confirmed:false},{name:"Packing List",confirmed:false},{name:"Invoice",fileUrl:"https://private.invalid/doc",confirmed:false},{name:"KYC",confirmed:true}]})],user,now);
 assert.equal(tasks.filter(t=>t.kind==="documents").length,2);
 assert.ok(tasks.some(t=>t.title==="Obtain and upload Packing List"));assert.ok(tasks.some(t=>t.title==="Verify Invoice"));
 assert.ok(!JSON.stringify(tasks).includes("private.invalid"));
 assert.ok(tasks.some(t=>t.kind==="status"&&t.title.includes("progress")));
});
test("document confirmations clear tasks and expose readiness, without advancing the job",()=>{
 const j=job({documents:[{name:"Invoice",confirmed:true,confirmedAt:fresh}]});
 const tasks=buildJobWork([j],user,now);
 assert.ok(!tasks.some(t=>t.kind==="documents"));assert.ok(tasks.some(t=>t.title.includes("next job stage")));
});
test("explicit ETA requires verification only if due and no actual for the same step",()=>{
 const estimate={cycleStep:"vessel_arrived_pod",eventType:"eta",status:"Vessel arrival",eta:new Date(now-3600000),createdAt:old};
 const j=job({containers:[{containerNumber:"DEMO1234567",events:[estimate]}]});
 const t=buildJobWork([j],user,now).find(t=>t.deadlineLabel);
 assert.equal(t.priority,"P1");assert.equal(t.deadline,now-3600000);
 const done=job({containers:[{containerNumber:"DEMO1234567",events:[estimate,{...estimate,eventType:"actual",actualDeparture:fresh}]}]});
 assert.ok(!buildJobWork([done],user,now).some(t=>t.deadlineLabel));
});
test("quote lifecycle switches between request, technical draft, finalized waiting, approved action",()=>{
 const prepare=buildQuoteWork([quote()],user,new Set(),now);
 assert.equal(prepare[0].source,"quote");assert.ok(prepare[0].title.includes("Prepare"));
 const draft=buildQuoteWork([quote({technical:tech({status:"draft"})})],user,new Set(),now);
 assert.equal(draft[0].title,"Finish technical quotation draft");
 const sent=buildQuoteWork([quote({technical:tech()})],user,new Set(),now)[0];
 assert.equal(sent.source,"finalized");assert.equal(sent.priority,"P1");assert.equal(sent.record.href,"/dashboard/admin/finalized-quotes/"+id(3));assert.equal(sent.record.parentQuoteId,id(2));
 const accepted=buildQuoteWork([quote({technical:tech({status:"client_approved"})})],user,new Set(),now)[0];
 assert.equal(accepted.title,"Create job from approved quotation");assert.equal(accepted.priority,"P1");
 assert.equal(buildQuoteWork([quote({technical:tech({status:"client_approved"})})],user,new Set([id(2)]),now).length,0);
 assert.equal(buildQuoteWork([quote({status:"closed"})],user,new Set(),now).length,0);
 assert.equal(buildQuoteWork([quote({assignedTo:null,technical:tech()})],user,new Set(),now).length,0);
 assert.equal(buildQuoteWork([quote({source:"INTERNAL",assignedTo:"other"})],user,new Set(),now).length,0);
});
test("quote validity and follow-up use recorded dates; expired revised evidence reopens",()=>{
 const q=quote({technical:tech({quoteValidity:{type:"DATE",validTill:new Date(now+2*86400000)}})});
 const first=buildQuoteWork([q],user,new Set(),now)[0];assert.equal(first.suggested,"waiting");
 const d=decisionFor(first,null,"done",now);
 const later=buildQuoteWork([q],user,new Set(),now+3*86400000)[0];assert.equal(later.priority,"P1");assert.equal(later.suggested,"open");assert.equal(applyDecision(later,d).state,"open");
 const vessel=buildQuoteWork([quote({technical:tech({quoteValidity:{type:"VESSEL",validTill:new Date(now-1000)}})})],user,new Set(),now)[0];assert.equal(vessel.deadline,null);
});
test("email and ERP remain linked context, not auto-completed or conflated",()=>{
 const jobs=buildJobWork([job({documents:[{name:"Packing List",confirmed:false}]})],user,now);
 const q=quote(),quotes=buildQuoteWork([q],user,new Set(),now);
 const e={id:id(4),kind:"documents",target:"packing list",subject:"Quote no. DEMO-Q-001",evidence:"Please provide packing list"};
 const result=enrichEmailTasks([e],[...jobs,...quotes],new Map([[e.id,{id:id(1),label:"DEMO-001",status:"active"}]]),[q])[0];
 assert.equal(result.source,"email");assert.equal(result.quote.id,id(2));assert.equal(result.matchedDocument,true);assert.ok(result.relatedActions.some(x=>x.source==="job"));assert.ok(result.relatedActions.some(x=>x.source==="quote"));
 assert.equal(enrichEmailTasks([e],[],new Map(),[q,{...q,_id:id(5)}])[0].quote,null);
});
test("daily order prioritizes open urgent work over reviewed tasks; fictional source examples cover all ERP sources",()=>{
 const sample=erpDemo(user,now);
 const tasks=[...buildJobWork(sample.jobs,user,now),...buildQuoteWork(sample.quotes,user,sample.linkedQuoteIds,now)];
 for(const s of ["job","quote","finalized"])assert.ok(tasks.some(t=>t.source===s));
 const first={...tasks[0],priority:"P1",state:"done"},second={...tasks[1],priority:"P3",state:"open"};
 assert.equal(rankDaily([first,second])[0].id,second.id);
});
test("record context includes authorized active records even with no recommendation and no file URLs",async()=>{
 const {contextRecords}=await import("../lib/ai/erp-work.mjs");
 const j=job({documents:[{name:"Invoice",confirmed:true,fileUrl:"https://private.invalid/file"}],stage:"Transit",containers:[{events:[{createdAt:fresh,status:"In transit"}]}]});
 assert.equal(buildJobWork([j],user,now).length,0);
 const result=contextRecords({jobs:[j,job({_id:id(8),assignedTo:"other",createdBy:"other"})],quotes:[quote({technical:tech({status:"client_approved"})})],linkedQuoteIds:new Set([id(2)])},user);
 assert.equal(result.length,2);assert.ok(result.some(r=>r.source==="job"&&r.pendingDocuments===0));assert.ok(result.some(r=>r.source==="finalized"&&r.jobExists));
 assert.ok(!JSON.stringify(result).includes("private.invalid"));
});
