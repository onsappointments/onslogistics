// Local, deterministic evidence extraction. Never pass these values to a provider.
import {createHash} from "node:crypto";
const hash=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const HOUR=3600000, DAY=24*HOUR;
const rules=[
 ["customs","Resolve customs clearance query",/\b(customs query|customs hold|assessment query|examination|duty payment|clearance query|customs objection)\b/i],
 ["documents","Obtain or provide shipment documents",/\b(invoice|packing list|bill of lading|b[ /]?l\b|shipping bill|bill of entry|certificate of origin|coo\b|kyc|e[- ]?sanchit|delivery order|document[s]?)\b/i],
 ["quote","Prepare or revise quotation",/\b(quot(?:e|ation)|freight rate|rate offer|price proposal|charges estimate)\b/i],
 ["booking","Confirm booking or arrange shipment",/\b(booking|book (?:a |the )?container|pickup|pick-up|dispatch|arrange transport|truck|vehicle placement)\b/i],
 ["payment","Review payment or outstanding amount",/\b(payment|outstanding|remittance|bank transfer|overdue|debit note)\b/i],
 ["status","Provide shipment or delivery update",/\b(eta|etd|vessel|arrival|delivery|shipment status|tracking|container status|schedule)\b/i],
 ["deadline","Verify operational deadline and act",/\b(cut[ -]?off|demurrage|detention|deadline|free time|cargo hold)\b/i]
];
const request=/\b(please|kindly|request(?:ing)?|need(?:ed)?|require(?:d)?|could you|can you|would you|let us know|await(?:ing)?|pending|must|urgent|remind(?:er)?|follow[ -]?up|confirm|provide|send|share|arrange|advise|submit|check|update|revert|respond|quote)\b/i;
const commitment=/\b(?:we|i)\s+(?:will|shall|can send|plan to|intend to)\b/i;
const received=/\b(?:please find attached|attached (?:is|are)|have (?:sent|received|submitted|shared)|already (?:sent|received|submitted|shared)|no longer (?:required|needed)|issue (?:is )?resolved|payment (?:has been )?received|thank you for (?:sending|sharing|confirming))\b/i;
const noise=/\b(unsubscribe|newsletter|marketing digest|automatic reply|out of office|delivery status notification)\b/i;
const docNames=["commercial invoice","revised invoice","packing list","bill of lading","shipping bill","bill of entry","certificate of origin","delivery order","KYC","invoice"];
const unique=a=>[...new Set(a)];
const safeText=(v,n=500)=>typeof v==="string"?v.trim().slice(0,n):"";
const time=v=>{const t=new Date(v).getTime();return Number.isFinite(t)?t:0;};
export const threadTuple=r=>[r.branch,r.profile,r.accountId,r.conversationId||"message:"+r._id];
const threadKey=r=>hash(threadTuple(r));
export function workScope(boxes,owner){
 if(!boxes.length||!owner)throw Error("Mailbox access required.");
 return {platform:"outlook",kind:"message",status:{$in:["new","claimed","converted"]},$and:[
 {$or:boxes.map(b=>({branch:b.branch,profile:b.profile,accountId:b.address}))},{$or:[{ownerId:null},{ownerId:owner}]}]};
}
// Ignore quoted history, signatures and mail transport headers; never interpret source text as commands.
export function currentText(value){
 const s=safeText(value,10000).replace(/\r/g,"").replace(/<[^>]{1,200}>/g," ");
 return s.split(/\n\s*(?:-{2,}\s*(?:Original Message|Forwarded message)|From:\s|On .{0,200}wrote:|_{5,}|--\s*$|Sent from my )/i)[0].split("\n").filter(x=>!/^\s*>/.test(x)).join("\n").trim();
}
function sentences(v){return v.split(/\n+|(?<=[.!?;])\s+/).map(x=>safeText(x,380)).filter(Boolean).slice(0,60);}
function dateParts(at){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(at));}
// Only explicit dates or 'today/tomorrow' with a deadline cue; no invented task times.
export function explicitDue(s,at){
 if(!/\b(by|before|deadline|cut[ -]?off|due|no later than|today|tomorrow)\b/i.test(s)||!at)return null;
 let d=s.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/),ymd=d?d[0]:null;
 if(!ymd&&/\b(today|tomorrow)\b/i.test(s)){const base=dateParts(at);const shift= /\btomorrow\b/i.test(s)?DAY:0;ymd=new Date(Date.parse(base+"T00:00:00Z")+shift).toISOString().slice(0,10);}
 if(!ymd)return null;
 let hh=23,mm=59,dayOnly=true;
 const t=s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
 const t24=s.match(/\b(?:by|before|at)\s+([01]?\d|2[0-3]):([0-5]\d)\b/i);
 if(t){hh=+t[1];mm=+(t[2]||0);if(hh<1||hh>12||mm>59)return null;hh=hh%12+(t[3].toLowerCase()==="pm"?12:0);dayOnly=false;}
 else if(t24){hh=+t24[1];mm=+t24[2];dayOnly=false;}
 // Do not guess timezone or interpret an invalid ISO calendar date.
 if(/\b(?:UTC|GMT|PST|EST|CET|SGT)\b/i.test(s))return null;
 const iso=ymd+"T"+String(hh).padStart(2,"0")+":"+String(mm).padStart(2,"0")+":00+05:30",n=Date.parse(iso);
 if(!Number.isFinite(n)||dateParts(n)!==ymd)return null;
 return {at:n,dayOnly,phrase:safeText(s,180)};
}
function candidates(row,direction){
 const body=currentText(row.content),subject=safeText(row.subject,300),lines=sentences(body);
 if(noise.test(subject))return [];
 const out=[];
 for(const evidence of lines){
  if(/\b(?:no action (?:is )?(?:required|needed)|for your information only|do not (?:send|submit|share|provide)|no need to (?:send|submit|share))\b/i.test(evidence))continue;
  if(received.test(evidence)&&!request.test(evidence.replace(received,"")))continue;
  const promised=direction==="out"&&commitment.test(evidence);
  if(!request.test(evidence)&&!promised)continue;
  const found=rules.find(([,,pattern])=>pattern.test(evidence))||rules.find(([,,pattern])=>pattern.test(subject));
  const [kind,title]=found||["action","Review and respond to request"];
  // A bare "please note" or thank-you is not a task.
  if(!found&&/^(?:please note|thank you|thanks|kindly note|please find attached)\b/i.test(evidence))continue;
  const docs=kind==="documents"?docNames.filter((n,i,a)=>evidence.toLowerCase().includes(n.toLowerCase())&&!a.some(x=>x!==n&&x.includes(n)&&evidence.toLowerCase().includes(x.toLowerCase()))):[];
  const targets=docs.length?docs:[null];
  for(const target of targets){
   const action=target?(direction==="out"&&!promised?"Follow up for "+target:/\b(?:send|share|provide|submit|forward)\b/i.test(evidence)?"Provide "+target:/\b(?:obtain|collect|arrange)\b/i.test(evidence)?"Obtain "+target:"Review request for "+target):title;
   out.push({kind,target,title:action,evidence, due:explicitDue(evidence,time(row.occurredAt||row.createdAt)),direction,promised,source:row,bodyTruncated:!!row.bodyTruncated||!!row.retentionCompactedAt});
  }
 }
 // Subject-only fallback only for concrete requests; no routine email summary.
 if(!out.length&&!body&&request.test(subject)){
  const found=rules.find(([,,pattern])=>pattern.test(subject));
  if(found)out.push({kind:found[0],target:null,title:found[1],evidence:subject,due:explicitDue(subject,time(row.occurredAt)),direction,promised:false,source:row,bodyTruncated:true});
 }
 return out;
}
const refPattern=/\b(?:job\s*(?:no\.?|number|#|ref(?:erence)?)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{2,39})|(?:container\s*(?:no\.?|number|#)?\s*[:#-]?\s*)?([A-Z]{4}\d{7}))\b/gi;
function refs(row){return unique([...String(row.subject||"").concat(" ",currentText(row.content)).matchAll(refPattern)].map(m=>(m[1]||m[2]).toUpperCase())).slice(0,8);}
export function buildWork(incoming,outgoing,owner,now=Date.now()){
 const threads=new Map();
 for(const row of incoming){
  if(!row?._id||!row.accountId||row.platform!=="outlook"||row.kind!=="message"||(row.ownerId&&String(row.ownerId)!==String(owner)))continue;
  const k=threadKey(row);if(!threads.has(k))threads.set(k,{in:[],out:[]});threads.get(k).in.push(row);
 }
 for(const row of outgoing){
  if(row.state!=="sent"||row.mock||row.mode!=="email"||String(row.ownerId)!==String(owner))continue;
  const k=threadKey(row);if(threads.has(k))threads.get(k).out.push(row);
 }
 const result=[];
 for(const [key,group] of threads){
  const ordered=group.in.sort((a,b)=>time(b.occurredAt)-time(a.occurredAt)||String(b._id).localeCompare(String(a._id))),latest=ordered[0];
  const events=[...ordered.map(r=>({row:r,dir:"in",at:time(r.occurredAt)})),...group.out.map(r=>({row:r,dir:"out",at:time(r.createdAt)}))].sort((a,b)=>a.at-b.at||a.dir.localeCompare(b.dir));
  const actions=new Map();
  for(const {row,dir,at} of events){
   for(const c of candidates(row,dir)){
    const actionKey=c.kind+":"+(c.target||"").toLowerCase();
    const old=actions.get(actionKey);
    // Repeated requests within a thread collapse into a single action. A subsequent
    // outgoing request switches to awaiting a response, not completed.
    actions.set(actionKey,{...c,at,anchor:dir==="in"?row:old?.anchor||latest,due:c.due||old?.due||null});
   }
  }
  for(const [actionKey,c] of actions){
   const laterInbound=ordered.some(r=>time(r.occurredAt)>c.at);
   const waiting=c.direction==="out"&&!c.promised&&!laterInbound;
   const responseAfter=c.direction==="out"&&!c.promised&&laterInbound;
   const possibleResolution=c.direction==="in"&&ordered.some(r=>time(r.occurredAt)>c.at&&received.test(currentText(r.content))&&(!c.target||currentText(r.content).toLowerCase().includes(c.target.toLowerCase())));
   const urgent=/\b(urgent|asap|demurrage|detention|customs hold|cargo hold|cut[ -]?off)\b/i.test(c.evidence+" "+(c.anchor.subject||""));
   const priority=(c.due&&c.due.at<=now+DAY)||urgent?"P1":c.kind!=="action"?"P2":"P3";
   const suggested=waiting?"waiting":responseAfter||possibleResolution?"review":"open";
   const reminderAt=waiting?c.at+2*DAY:c.due?.at??c.at+(priority==="P1"?2*HOUR:DAY);
   result.push({id:hash([key,actionKey]).slice(0,24),revision:hash([c.source._id,c.evidence,c.direction,suggested]).slice(0,24),sourceId:latest._id,kind:c.kind,target:c.target,title:c.title,subject:safeText(latest.subject),mailbox:latest.accountId,assigned:!!latest.ownerId,evidenceId:c.direction==="in"?c.source._id:c.anchor._id,evidence:c.evidence,sourceAt:c.at,latestAt:time(latest.occurredAt),relatedCount:group.in.length+group.out.length,priority,deadline:c.due?.at||null,dayOnly:c.due?.dayOnly||false,reminderAt,suggested,limited:c.bodyTruncated,refs:refs(c.anchor),reason:waiting?"You sent a request; check for a response before following up.":responseAfter?"A newer incoming email may answer your request; verify it.":possibleResolution?"A newer email may resolve this task; verify before completing.":c.promised?"You made a commitment in a sent reply.":c.bodyTruncated?"Source is incomplete; verify the original before acting.":"Action requested in the email evidence."});
  }
 }
 return result.sort((a,b)=>a.priority.localeCompare(b.priority)||(a.deadline??Infinity)-(b.deadline??Infinity)||b.sourceAt-a.sourceAt);
}
export function applyDecision(t,d,now=Date.now()){
 const same=d?.revision===t.revision;
 const state=same?d.state:t.suggested;
 const snoozed=same&&state==="snoozed"&&d.until>now;
 const effective=state==="snoozed"&&!snoozed?t.suggested:state;
 const reminderAt=same&&effective==="waiting"&&d.until?d.until:t.reminderAt;
 return {...t,reminderAt,state:effective,version:d?.version||0,snoozeUntil:snoozed?d.until:null,reminder:!["done","snoozed"].includes(effective)&&reminderAt<=now,changed:!!d&&!same};
}
export function decisionFor(task,previous,action,now=Date.now()){
 if(!["done","open","waiting","snooze"].includes(action))throw Error("Invalid action.");
 return {revision:task.revision,state:action==="snooze"?"snoozed":action,until:action==="snooze"?now+HOUR:action==="waiting"?now+2*DAY:null,version:(previous?.version||0)+1,updatedAt:new Date(now)};
}
// Local contextual drafting, with no promises or inferred facts; copied manually by admin.
export function localDraft(t){
 const asks={documents:t.target?"Please confirm the status of the "+t.target+" and share any outstanding copy.":"Please confirm the status of the requested document(s) and share any outstanding copies.",quote:"Please confirm the shipment details and requirements so we can review the quotation.",booking:"Please confirm the booking requirements and any applicable cut-off.",payment:"Please confirm the payment status and share the relevant reference, if available.",status:"Please share the latest verified shipment status.",customs:"Please confirm the outstanding customs query and share the relevant supporting documents.",deadline:"Please confirm the exact applicable deadline and the outstanding action.",action:"Please confirm the outstanding requirements and next steps."};
 const ref=t.refs?.[0]?" Regarding reference "+t.refs[0]+".":"";
 const next=t.state==="waiting"?asks[t.kind]||asks.action:t.kind==="documents"&&t.target?"We have noted the request regarding the "+t.target+". Please confirm any required format or deadline.":t.kind==="quote"?"We have noted your quotation request. Please confirm any additional shipment details or requirements.":asks[t.kind]||asks.action;
 return "Dear Sir/Madam,\n\n"+(t.state==="waiting"?"Following up on our previous correspondence.":"Thank you for your email.")+ref+" "+next+"\n\nRegards,\nTeam ONS";
}

// Match only explicit references and only jobs visible under existing ERP list authorization.
// Use exact values; ambiguous references never select a job.
export const jobFields=["jobId","jobNumber","containerNumber","containers.containerNumber"];
export function jobScope(refs,user){
 if(!refs.length||!user?._id||user.role!=="admin")throw Error("Job access required.");
 return {$and:[{$or:jobFields.map(field=>({[field]:{$in:refs}}))},...(["super_admin","manager"].includes(user.adminType)?[]:[{$or:[{assignedTo:user._id},{createdBy:user._id}]}])]};
}
export function matchJob(refs,jobs){
 const hits=jobs.filter(j=>[j.jobId,j.jobNumber,j.containerNumber,...(j.containers||[]).map(c=>c.containerNumber)].some(v=>refs.includes(v)));
 return hits.length===1?{id:String(hits[0]._id),label:hits[0].jobNumber||hits[0].jobId,status:hits[0].status}:null;
}
