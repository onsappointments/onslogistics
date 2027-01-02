// Local ERP-derived recommendations. No provider receives these records or derived text.
import {createHash} from "node:crypto";
const DAY=86400000,HOUR=3600000;
const hash=v=>createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0,24);
const str=(v,n=160)=>typeof v==="string"?v.trim().slice(0,n):"";
const date=v=>v&&Number.isFinite(new Date(v).getTime())?new Date(v).getTime():null;
const eq=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const id=v=>String(v||"");
const assertUser=u=>{if(!u?._id||u.role!=="admin")throw Error("Admin required.");};
export function jobVisibility(user){
 assertUser(user);
 return ["super_admin","manager"].includes(user.adminType)?{}:{$or:[{assignedTo:user._id},{createdBy:user._id}]};
}
export function quoteVisibility(user,boxes=[],branches=[]){
 assertUser(user);
 const superAdmin=user.adminType==="super_admin";
 // Match list access, plus the stricter existing social-quote detail guard.
 return {$and:[
  {source:{$in:["CLIENT","INTERNAL"]}},
  ...(superAdmin?[]:[{$or:[{assignedTo:user._id},{source:"CLIENT",assignedTo:null}]}]),
  {$or:[
   {socialEnquiryId:{$exists:false}},{socialEnquiryId:null},{socialEnquiryId:""},
   {$and:[...(superAdmin?[]:[{assignedTo:user._id}]),{$or:[
    {socialPlatform:{$ne:"outlook"},socialBranch:{$in:branches}},
    ...boxes.map(b=>({socialPlatform:"outlook",socialMailbox:b.address,socialBranch:b.branch}))
   ]}]}
  ]}
 ]};
}
export function canSeeTechnical(quote,user){
 assertUser(user);
 return user.adminType==="super_admin"||eq(quote.assignedTo,user._id);
}
const assignee=(r,user)=>eq(r.assignedTo,user._id);
const labelFor=r=>str(r.jobNumber||r.jobId||r.quoteNo)||"ERP record";
const party=r=>str(r.company,150);
function candidate({source,record,user,code,kind,title,evidence,priority="P2",deadline=null,suggested="open",reminderAt=null,revision=[],target=null,context={},deadlineLabel=null,now}){
 const recordId=id(record._id),at=date(record.updatedAt)||date(record.createdAt)||now;
 if(!/^[a-f0-9]{24}$/.test(recordId))return null;
 const label=labelFor(record);
 const href=source==="job"?"/dashboard/admin/jobs/"+recordId:source==="finalized"?"/dashboard/admin/finalized-quotes/"+recordId:"/dashboard/admin/quotes/"+recordId;
 return {id:hash([source,recordId,code]),revision:hash([source,recordId,code,...revision]),source,sourceId:recordId,evidenceId:null,kind,target,title,subject:[label,party(record)].filter(Boolean).join(" · "),mailbox:null,assigned:assignee(record,user),evidence,sourceAt:at,latestAt:at,relatedCount:0,priority,deadline,deadlineLabel,dayOnly:source==="finalized"&&!!deadline,reminderAt:reminderAt??deadline??at+DAY,suggested,limited:false,refs:[label],reason:"Based on the current ERP record; verify and perform the action in the existing workflow.",record:{label,status:record.status,href,...context}};
}
function eventDate(e){return Math.max(date(e.updatedAt)||0,date(e.createdAt)||0,date(e.actualDeparture)||0,date(e.eventDate)||0);}
function documentKey(name){return str(name).toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
export function documentFamily(name){
 const x=documentKey(name);
 if(/\bpacking list\b/.test(x))return "packing list";
 if(/\binvoice\b/.test(x))return "invoice";
 if(/\b(?:bill of lading|mbl|hbl)\b/.test(x))return "bill of lading";
 if(/\bshipping bill\b/.test(x))return "shipping bill";
 if(/\bbill of entry\b/.test(x))return "bill of entry";
 if(/\bcertificate of origin\b/.test(x))return "certificate of origin";
 if(/\bkyc\b/.test(x))return "kyc";
 if(/\bdelivery order\b/.test(x))return "delivery order";
 return x;
}
export function buildJobWork(jobs,user,now=Date.now()){
 assertUser(user);
 const tasks=[];
 for(const j of jobs){
  if(!["new","active"].includes(j.status))continue;
  if(!["super_admin","manager"].includes(user.adminType)&&!eq(j.assignedTo,user._id)&&!eq(j.createdBy,user._id))continue;
  const at=date(j.updatedAt)||date(j.createdAt)||now,old=now-at>=2*DAY;
  const base={source:"job",record:j,user,now,context:{stage:str(j.stage),shipmentType:str(j.shipmentType),currentStage:Number.isFinite(j.currentStage)?j.currentStage:null}};
  const add=o=>{const t=candidate({...base,...o});if(t)tasks.push(t);};
  if(!j.assignedTo&&["super_admin","manager"].includes(user.adminType))add({code:"assign",kind:"action",title:"Assign job to an operations admin",evidence:"Job has no assigned admin.",priority:old?"P1":"P2",revision:[j.status,"unassigned"]});
  if(j.status==="new"){
   add({code:"initiate",kind:"action",title:"Review and initiate new job",evidence:"Job is still in New status. Review its shipment details and initiate through ERP when ready.",priority:old?"P1":"P2",revision:[j.status,id(j.assignedTo)]});
   continue;
  }
  const docs=Array.isArray(j.documents)?j.documents.filter(d=>str(d.name)):[];
  if(!docs.length){
   add({code:"configure-docs",kind:"documents",title:"Review required job documents",evidence:"No document checklist is configured on this active job.",priority:"P2",revision:[j.status,"no-docs"]});
  }
  const seen=new Set();
  for(const d of docs){
   const name=str(d.name),key=documentKey(name);
   if(!key||seen.has(key))continue;seen.add(key);
   // A duplicate checklist entry with mixed confirmation must never be marked as done.
   const items=docs.filter(v=>documentKey(v.name)===key);
   if(items.every(v=>v.confirmed===true||v.isCompleted===true))continue;
   const uploaded=items.every(v=>Boolean(v.fileUrl||v.uploadedFile||v.uploadedAt)||v.confirmed===true||v.isCompleted===true);
   add({code:"document:"+key,kind:"documents",title:(uploaded?"Verify ":"Obtain and upload ")+name,evidence:uploaded?"Document is uploaded but confirmation is pending.":"Required ERP document is not recorded as uploaded/confirmed.",priority:old?"P2":"P3",target:name,revision:[j.status,key,uploaded,items.map(v=>[id(v._id),!!v.confirmed,!!v.isCompleted,date(v.uploadedAt),date(v.confirmedAt)])]});
  }
  // Use recorded operational events, not assumed schedules or fabricated ETA dates.
  const events=(Array.isArray(j.containers)?j.containers:[]).flatMap(c=>Array.isArray(c.events)?c.events:[]);
  const latest=events.reduce((a,b)=>!a||eventDate(b)>eventDate(a)?b:a,null);
  const last=latest?eventDate(latest):date(j.createdAt)||at;
  if(last&&now-last>=2*DAY)add({code:"progress",kind:"status",title:"Check and update shipment progress",evidence:latest?"No newer recorded operational event for at least 48 hours. Last recorded: "+(str(latest.status)||"shipment event")+".":"No operational event is recorded on this active job; review current progress.",priority:"P2",reminderAt:last+2*DAY,revision:[j.status,last,str(latest?.status),str(j.stage)]});
  // A recorded estimate without a recorded actual for the same step merits verification,
  // not an assertion that the shipment is late. Do not use generic eventDate as an ETA.
  for(const c of Array.isArray(j.containers)?j.containers:[]){
   const evs=Array.isArray(c.events)?c.events:[],estimates=new Map();
   for(const e of evs)if(e.eventType==="eta"&&str(e.cycleStep)&&date(e.eta)){
    const previous=estimates.get(e.cycleStep);
    if(!previous||eventDate(e)>eventDate(previous))estimates.set(e.cycleStep,e);
   }
   for(const [step,e] of estimates){
    const due=date(e.eta);
    if(due>now+DAY||evs.some(v=>v.cycleStep===step&&(v.eventType==="actual"||date(v.actualDeparture))))continue;
    const container=str(c.containerNumber)||"pre-allocation",name=str(e.status)||"shipment milestone";
    add({code:"eta:"+container+":"+step,kind:"status",title:"Verify estimated "+name,evidence:"The recorded estimate is due or has passed; no actual event is stored for this step. Confirm the real status.",priority:"P1",deadline:due,deadlineLabel:"Recorded estimate to verify",revision:[step,container,due],context:{...base.context,container:container==="__PRE_CONTAINER__"?null:container}});
   }
  }
  if(docs.length&&docs.every(d=>d.confirmed===true||d.isCompleted===true)&&String(j.stage).toLowerCase()==="documentation")add({code:"stage-review",kind:"action",title:"Review readiness for the next job stage",evidence:"All recorded documents are confirmed and job stage is still Documentation. Verify the workflow before progressing.",priority:"P2",revision:[j.status,str(j.stage),j.currentStage,docs.map(d=>[documentKey(d.name),date(d.confirmedAt)])]});
 }
 return tasks;
}
function quoteRecord(q,t){return {...t,quoteNo:q.quoteNo,company:q.company,assignedTo:q.assignedTo};}
export function buildQuoteWork(quotes,user,linkedQuoteIds=new Set(),now=Date.now()){
 assertUser(user);
 const tasks=[];
 for(const q of quotes){
  const t=q.technical;
  const closed=["closed","rejected"].includes(q.status),linked=linkedQuoteIds.has(id(q._id));
  if(!["CLIENT","INTERNAL"].includes(q.source))continue;
  if(user.adminType!=="super_admin"&&!eq(q.assignedTo,user._id)&&!(q.source==="CLIENT"&&q.assignedTo==null))continue;
  const at=date(t?.updatedAt)||date(q.updatedAt)||date(q.createdAt)||now;
  const base={source:"quote",record:q,user,now,kind:"quote",context:{shipmentType:str(q.shipmentType),quoteType:q.source}};
  const add=o=>{const result=candidate({...base,...o});if(result)tasks.push(result);};
  if(t&&!canSeeTechnical(q,user))continue;
  if(linked)continue; // A job already exists; job workflow is the source of truth.
  if(t&&["sent_to_client","client_approved"].includes(t.status)){
   // Only show finalized actions with a real finalized amount; no financial details are exposed.
   if(!(t.grandTotalINR>0))continue;
   const record=quoteRecord(q,t),final={source:"finalized",record,context:{quoteType:q.source,shipmentType:str(t.shipmentType||q.shipmentType),quoteStatus:t.status,parentQuoteId:id(q._id)}};
   if(t.status==="client_approved"){
    add({...final,code:"create-job",kind:"booking",title:"Create job from approved quotation",evidence:"Client has approved the finalized quote. No existing job is recorded against its parent quote.",priority:"P1",revision:[t.status,id(q.assignedTo)]});
   }else if(!closed){
    const validity=t.quoteValidity?.type==="DATE"?date(t.quoteValidity.validTill):null;
    const expired=validity!==null&&validity<now,soon=validity!==null&&validity<=now+DAY;
    add({...final,code:"follow-up",title:expired?"Review expired quotation and contact client":soon?"Follow up before quotation validity expires":"Follow up on finalized quotation",evidence:expired?"Recorded quotation validity date has passed. Verify rates before reissuing.":soon?"Recorded quotation validity ends within 24 hours.": "Finalized quote was sent to client; acceptance has not been recorded.",priority:expired||soon?"P1":now-at>=2*DAY?"P2":"P3",deadline:validity,deadlineLabel:"Recorded quote validity",suggested:expired||soon?"open":"waiting",reminderAt:Math.min(validity??Infinity,at+2*DAY),revision:[t.status,validity,expired,soon,id(q.assignedTo)]});
   }
   continue;
  }
  if(closed)continue;
  if(t&&["draft","internal_review","client_rejected"].includes(t.status)){
   add({code:"technical:"+t.status,title:t.status==="draft"?"Finish technical quotation draft":t.status==="internal_review"?"Review technical quotation": "Review rejected quotation",evidence:"Technical quotation status: "+t.status.replaceAll("_"," ")+".",priority:now-at>=DAY?"P2":"P3",revision:[t.status,date(t.updatedAt),id(q.assignedTo)]});
  }else if(!t&&["pending","reviewing"].includes(q.status)){
   add({code:"prepare",title:q.assignedTo==null?"Review unassigned quotation request":"Prepare customer quotation",evidence:(q.source==="INTERNAL"?"Internal":"Client")+" quote is "+q.status+"; no technical quotation is recorded.",priority:now-at>=DAY?"P1":"P2",revision:[q.status,id(q.assignedTo),date(q.updatedAt)]});
  }else if(!t&&q.status==="indicative_sent"){
   add({code:"indicative-followup",title:"Follow up on indicative quote",evidence:"Indicative quote sent; customer approval has not been recorded.",priority:now-at>=2*DAY?"P2":"P3",suggested:"waiting",reminderAt:at+2*DAY,revision:[q.status,id(q.assignedTo)]});
  }else if(!t&&q.status==="approved"){
   add({code:"approved-review",title:"Review approved quote for job creation",evidence:"Quote is approved but no associated job or finalized technical quote is recorded. Check the appropriate ERP workflow.",priority:"P1",revision:[q.status,id(q.assignedTo)]});
  }
 }
 return tasks;
}
export function enrichEmailTasks(email,erpTasks,jobMatches,quotes){
 // Context only; never merge/close independent obligations based on a guessed equivalence.
 const quoteRefs=t=>[...new Set([...String(t.subject||"").concat(" ",t.evidence||"").matchAll(/\b(?:quote|quotation)\s*(?:no\.?|number|#|ref(?:erence)?)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{2,39})\b/gi)].map(m=>m[1].toUpperCase()))];
 return email.map(t=>{
  const job=jobMatches.get(t.id)||null,refs=quoteRefs(t),qs=quotes.filter(q=>typeof q.quoteNo==="string"&&refs.includes(q.quoteNo.toUpperCase()));
  const quote=qs.length===1?{id:id(qs[0]._id),label:qs[0].quoteNo,status:qs[0].status}:null;
  const related=erpTasks.filter(e=>(job&&e.source==="job"&&e.sourceId===job.id)||(quote&&(e.source==="quote"&&e.sourceId===quote.id||e.source==="finalized"&&e.record?.parentQuoteId===quote.id)));
  return {...t,source:"email",job,quote,relatedActions:related.slice(0,6).map(e=>({id:e.id,title:e.title,source:e.source,priority:e.priority})),matchedDocument:job&&t.kind==="documents"&&t.target?related.some(e=>e.target&&documentFamily(e.target)===documentFamily(t.target)):false};
 });
}
export function rankDaily(tasks){
 return [...tasks].sort((a,b)=>Number(["done","snoozed"].includes(a.state))-Number(["done","snoozed"].includes(b.state))||a.priority.localeCompare(b.priority)||Number(!a.reminder)-Number(!b.reminder)||Number(!a.assigned)-Number(!b.assigned)||(a.deadline??Infinity)-(b.deadline??Infinity)||b.sourceAt-a.sourceAt||a.id.localeCompare(b.id));
}

// Minimal read-only context inventory for records even when no action is inferred.
export function contextRecords(erp,user){
 assertUser(user);
 const records=[];
 for(const j of erp.jobs){
  if(!["new","active"].includes(j.status)||(!["super_admin","manager"].includes(user.adminType)&&!eq(j.assignedTo,user._id)&&!eq(j.createdBy,user._id)))continue;
  const docs=Array.isArray(j.documents)?j.documents:[];
  records.push({id:id(j._id),source:"job",label:labelFor(j),company:party(j),status:j.status,stage:str(j.stage),shipmentType:str(j.shipmentType),assigned:assignee(j,user),pendingDocuments:docs.filter(d=>!(d.confirmed===true||d.isCompleted===true)).length,updatedAt:date(j.updatedAt),href:"/dashboard/admin/jobs/"+id(j._id)});
 }
 for(const q of erp.quotes){
  if(user.adminType!=="super_admin"&&!eq(q.assignedTo,user._id)&&!(q.source==="CLIENT"&&q.assignedTo==null))continue;
  const t=q.technical;
  if(t&&!canSeeTechnical(q,user))continue;
  const finalized=t&&["sent_to_client","client_approved"].includes(t.status)&&t.grandTotalINR>0;
  records.push({id:id(finalized?t._id:q._id),source:finalized?"finalized":"quote",label:labelFor(q),company:party(q),status:t?.status||q.status,quoteType:q.source,shipmentType:str(q.shipmentType),assigned:assignee(q,user),jobExists:erp.linkedQuoteIds.has(id(q._id)),updatedAt:date(t?.updatedAt)||date(q.updatedAt),href:finalized?"/dashboard/admin/finalized-quotes/"+id(t._id):"/dashboard/admin/quotes/"+id(q._id)});
 }
 return records.filter(r=>/^[a-f0-9]{24}$/.test(r.id)).sort((a,b)=>Number(!a.assigned)-Number(!b.assigned)||(b.updatedAt||0)-(a.updatedAt||0));
}
