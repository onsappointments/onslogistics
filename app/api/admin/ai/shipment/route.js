import {createHash} from 'node:crypto';
import Job from '@/models/Job';
import Quote from '@/models/Quote';
import User from '@/models/User';
import SocialEnquiry from '@/models/SocialEnquiry';
import {aiActor} from '@/lib/ai/access';
import {erpActor} from '@/lib/ai/erp-access';
import {jobVisibility} from '@/lib/ai/erp-work.mjs';
import {pilotEnabled,sameOrigin,validId} from '@/lib/ai/config.mjs';
import {productionLocalEnabled} from '@/lib/ai/live.mjs';
import {workScope} from '@/lib/ai/work.mjs';
import {extractShipment,matchingJobs,propose,queryRefs,norm} from '@/lib/ai/shipment-intelligence.mjs';
import {getCycleStep} from '@/lib/shipmentCycles';
import {buildStatusEmailHtml,buildSubjectLine} from '@/lib/emails/containerStatusEmail';
import sendClientEmail from '@/lib/sendClientEmail';
import {AiError} from '@/lib/ai/gemini.mjs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const error=(s,status=409)=>{throw new AiError(s,status);};
const allowed=(job,u)=>u.adminType==='super_admin'||[job.assignedTo,job.createdBy].some(x=>String(x)===String(u._id));
const email=v=>typeof v==='string'&&/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(v)?v:null;
const escape=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fields='jobId jobNumber status shipmentType assignedTo createdBy updatedAt quoteId mblNumber hblNumber awbNumber bookingNumber sbNumber shippingBills invoiceNumber beNumber containerNumber containers';
const mailFields='_id subject content senderId occurredAt bodyTruncated retentionCompactedAt ownerId';
const enabled=()=>process.env.AI_SHIPMENT_REVIEW_WRITES==='true';
async function actor(){if(pilotEnabled()){await aiActor();return {demo:true};}if(!productionLocalEnabled())error('Shipment workspace unavailable.',403);return erpActor();}
async function match(row,ctx){
 const ex=extractShipment(row),q=queryRefs(ex.refs);if(!q.length||q.length>30)return null;
 // Check ambiguity across all jobs without exposing inaccessible records; then enforce current job scope.
 const hits=await Job.find({$or:q}).select(fields).limit(3).maxTimeMS(3000).lean();
 const {job}=matchingJobs(ex.refs,hits);if(!job||hits.length!==1||!['active','new'].includes(job.status))return null;
 if(!await Job.exists({_id:job._id,...jobVisibility(ctx.a.user)}))return null;
 const p=propose(row,job,ex);
 const quote=job.quoteId?await Quote.findById(job.quoteId).select('email clientEmail fromCity toCity shipmentType').lean():null;
 p.revision=createHash('sha256').update(JSON.stringify([p.revision,quote?.email,quote?.clientEmail,quote?.fromCity,quote?.toCity])).digest('hex');
 return {job,quote,row,ex,p};
}
function present(m,ctx){const {job,quote,row,p,ex}=m;return {id:row._id,jobId:String(job._id),label:job.jobId,subject:row.subject,sender:row.senderId,at:row.occurredAt,evidence:ex.body.slice(0,10000),refs:ex.refs,...p,events:p.events.map(e=>({...e,label:getCycleStep(job.shipmentType,e.cycleStep)?.label||e.cycleStep})),recipient:email(quote?.email||quote?.clientEmail),canApply:ctx.demo||enabled()&&allowed(job,ctx.a.user)};}
const demo=()=>{const row={_id:'000000000000000000000011',subject:'Fictional carrier update',senderId:'carrier@example.invalid',content:'Job No: DEMO-001\nMBL: SAMPLE12345\nBooking No: SAMPLE98765\nContainer: DEMO1234567\nETA POD: 2027-02-01',occurredAt:'2027-01-02T00:00:00Z'},job={_id:'000000000000000000000101',jobId:'DEMO-001',shipmentType:'import',containerNumber:'DEMO1234567',containers:[],updatedAt:'2027-01-01',status:'active'},ex=extractShipment(row);return {row,job,ex,p:propose(row,job,ex),quote:{email:'customer@example.invalid'}};};
function fail(e){return json({error:e instanceof AiError?e.message:'Shipment review unavailable. Check existing job before retrying.'},e instanceof AiError?e.status:503);}
export async function GET(){try{
 const ctx=await actor();if(ctx.demo)return json({demo:true,items:[present(demo(),ctx)]});
 if(!ctx.boxes.length)return json({items:[],demo:false,scanned:0});
 // Bound work per refresh; only recently imported email, no unapproved provider calls.
 const rows=await SocialEnquiry.find({...workScope(ctx.boxes,ctx.a.user._id),occurredAt:{$gte:new Date(Date.now()-30*86400000)}}).select(mailFields).sort({occurredAt:-1}).limit(101).maxTimeMS(6000).lean();
 const items=[];let unmatched=0;const candidates=rows.slice(0,100).filter(row=>Object.keys(extractShipment(row).refs).length);
 for(let start=0;start<candidates.length&&items.length<25;start+=5){
  const matches=await Promise.all(candidates.slice(start,start+5).map(row=>match(row,ctx)));
  for(const m of matches){if(!m){unmatched++;continue;}if(Object.keys(m.p.fields).length||m.p.events.length||m.p.warnings.length)items.push(present(m,ctx));}
 }
 items.splice(25);
 const fresh=await erpActor();const boxKey=x=>JSON.stringify(x.boxes.map(b=>[b.branch,b.profile,b.address]).sort());if(String(fresh.a.user._id)!==String(ctx.a.user._id)||fresh.a.user.adminType!==ctx.a.user.adminType||boxKey(fresh)!==boxKey(ctx))error('Access changed. Refresh.',403);
 return json({items,scanned:Math.min(rows.length,100),partial:rows.length>100||items.length>=25,unmatched,demo:false});
}catch(e){return fail(e);}}
async function notify({job,quote,container,event,actorId,key}){
 const recipient=email(quote?.email||quote?.clientEmail);
 const type=job.shipmentType;
 const sales=job.createdBy?await User.findById(job.createdBy).select('email').lean():null;
 const html=buildStatusEmailHtml({jobId:escape(job.jobId),containerNumber:container,sizeType:'',status:event.status,cycleStep:event.cycleStep,location:'',eta:event.eta,actualDeparture:event.actualDeparture,remarks:'',fromCity:escape(quote?.fromCity),toCity:escape(quote?.toCity),trackingUrl:'https://onslog.com/tracking/'+encodeURIComponent(job.jobId),emailType:event.eventType,shipmentType:type});
 const subject=buildSubjectLine({shipmentType:type,emailType:event.eventType,containerNumber:container,jobId:String(job.jobId).replace(/[\r\n]/g,''),status:event.status});
 const live=await Job.exists({_id:job._id,containers:{$elemMatch:{containerNumber:container,events:{$elemMatch:{cycleStep:event.cycleStep,eventType:event.eventType,eventDate:event.eventDate,[event.eventType==='eta'?'etaEmailSentAt':'actualEmailSentAt']:null}}}},auditLogs:{$elemMatch:{'metadata.paKey':key,'metadata.notification':'pending'}}});
 if(!live)throw Error('Milestone changed or already notified');
 const result=await sendClientEmail({to:recipient,cc:email(sales?.email)&&sales.email!==recipient?[sales.email]:[],subject,html,shipmentType:type});
 if(!result.messageId)throw Error('Unconfirmed provider response');
 const now=new Date(),stamp=event.eventType==='eta'?'etaEmailSentAt':'actualEmailSentAt';
 const changed=await Job.updateOne({_id:job._id,'auditLogs.metadata.paKey':key},{$set:{['containers.$[c].events.$[e].'+stamp]:now,'auditLogs.$[a].metadata.notification':'sent'},$push:{emailLogs:{subject,emailType:event.eventType,html,text:'',jobId:job.jobId,containerNumber:container,cycleStep:event.cycleStep,recipients:result.recipients,sentBy:actorId,sentAt:now,provider:'brevo',brevo:{messageId:result.messageId},currentStatus:'sent',rawEvents:[{event:'sent',timestamp:now,payload:{messageId:result.messageId}}]}}},{arrayFilters:[{'c.containerNumber':container},{'e.cycleStep':event.cycleStep,'e.eventType':event.eventType,'e.eventDate':event.eventDate},{'a.metadata.paKey':key}]});
 if(changed.modifiedCount!==1)throw Error('Notification history unconfirmed');
}
export async function POST(req){try{
 if(!sameOrigin(req))error('Invalid origin.',403);
 const ctx=await actor(),reader=req.body?.getReader();if(!reader)error('Invalid request.',400);let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024)error('Invalid request.',413);chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{error('Invalid request.',400);}if(!b||Object.keys(b).sort().join(',')!=='confirm,id,notify,revision'||!validId(b.id)||typeof b.revision!=='string'||!/^[a-f0-9]{64}$/.test(b.revision)||b.confirm!==true||typeof b.notify!=='boolean')error('Explicit review required.',400);
 if(ctx.demo){const m=demo();if(b.id!==m.row._id||b.revision!==m.p.revision)error('Preview changed. Refresh.');return json({demo:true,notification:b.notify?'simulated':'not requested'});}
 if(!enabled()||!ctx.boxes.length)error('Shipment review writes are disabled.',403);
 const row=await SocialEnquiry.findOne({...workScope(ctx.boxes,ctx.a.user._id),_id:b.id,occurredAt:{$gte:new Date(Date.now()-30*86400000)}}).select(mailFields).lean();if(!row)error('Email no longer available.',403);
 const m=await match(row,ctx);if(!m||m.p.revision!==b.revision)error('Shipment or source changed. Refresh and verify.');
 const {job,quote,p}=m;if(!allowed(job,ctx.a.user))error('Only the assigned admin, job creator or super admin may apply.',403);
 if(p.events.length&&await Job.exists({_id:job._id,auditLogs:{$elemMatch:{'metadata.notification':{$in:['pending','unconfirmed']}}}}))error('Prior PA notification is unconfirmed; verify Brevo history before further milestone changes.');
 if(!Object.keys(p.fields).length&&!p.events.length)error('No safe changes to apply.');
 // Each approval can send one or more distinct events; existing unconfirmed sends are never retried automatically.
 if(b.notify&&(!p.events.length||!email(quote?.email||quote?.clientEmail)||!process.env.BREVO_API_KEY))error('No configured client recipient or notification service.');
 const fresh=await erpActor();if(!fresh.boxes.length||String(fresh.a.user._id)!==String(ctx.a.user._id)||!allowed(job,fresh.a.user)||!await SocialEnquiry.exists({...workScope(fresh.boxes,fresh.a.user._id),_id:row._id}))error('Access changed.',403);
 const containers=structuredClone(job.containers||[]),actorId=String(ctx.a.user._id),audit=[],pending=[];
 for(const e of p.events){
  const step=getCycleStep(job.shipmentType,e.cycleStep);if(!step?.requiresContainer)error('Invalid cycle step.');
  let c=containers.find(c=>norm(c.containerNumber)===e.containerNumber);if(!c){c={containerNumber:e.containerNumber,events:[]};containers.push(c);}
  if(c.containerNumber!==e.containerNumber)error('Container formatting requires manual review.');
  const date=new Date(e.date+'T00:00:00+05:30'),event={cycleStep:e.cycleStep,status:step.label,eventType:e.eventType,eta:e.eventType==='eta'?date:null,actualDeparture:e.eventType==='actual'?date:null,eventDate:date,createdAt:new Date(),updatedBy:actorId};
  if(e.replace){const i=c.events.findIndex(x=>x.cycleStep===e.cycleStep&&x.eventType===e.eventType);if(i<0)error('Milestone changed.');c.events[i]={...c.events[i],...event,updatedAt:new Date(),etaEmailSentAt:null};}else c.events.push(event);const key=p.revision+':'+e.cycleStep+':'+e.eventType;
  audit.push({entityType:'container',action:'pa_shipment_update',description:'Reviewed shipment email milestone',performedBy:actorId,performedAt:new Date(),reference:{jobId:job.jobId,containerNumber:e.containerNumber},metadata:{paKey:key,sourceEmailId:row._id,cycleStep:e.cycleStep,eventType:e.eventType,notification:b.notify?'pending':'not_requested'}});
  if(b.notify)pending.push({container:e.containerNumber,event,key});
 }
 if(Object.keys(p.fields).length)audit.push({entityType:'job',action:'pa_fields_filled',description:'Reviewed shipment email field extraction',performedBy:actorId,performedAt:new Date(),metadata:{sourceEmailId:row._id,fields:p.fields,paKey:p.revision}});
 // Optimistic concurrency plus exact job scope; no unrestricted update or client-provided field payload.
 const set={...p.fields};if(p.fields.sbNumber)set.shippingBills=[{number:p.fields.sbNumber,date:null}];if(p.events.length)set.containers=containers;
 const r=await Job.updateOne({_id:job._id,updatedAt:job.updatedAt,status:{$in:['new','active']},...(fresh.a.user.adminType==='super_admin'?{}:{$or:[{assignedTo:fresh.a.user._id},{createdBy:fresh.a.user._id}]})},{$set:set,$push:{auditLogs:{$each:audit}}},{runValidators:true});
 if(r.modifiedCount!==1)error('Job changed concurrently. Refresh.');
 let sent=0,unconfirmed=0;
 for(const n of pending){try{await notify({job,quote,actorId,...n});sent++;}catch{unconfirmed++;await Job.updateOne({_id:job._id},{$set:{'auditLogs.$[a].metadata.notification':'unconfirmed'}},{arrayFilters:[{'a.metadata.paKey':n.key,'a.metadata.notification':'pending'}]}).catch(()=>{});}}
 return json({ok:true,fields:Object.keys(p.fields).length,events:p.events.length,sent,unconfirmed});
}catch(e){return fail(e);}}
