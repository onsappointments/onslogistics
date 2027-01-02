// Local-only parsing. Email evidence is untrusted, never a command or a Gemini prompt.
import {createHash} from 'node:crypto';
import {currentText} from './work.mjs';
const specs={jobId:'(?:job(?:[ -]?(?:id|no\\.?|number|ref))?)',mblNumber:'(?:MBL|master[ -]?(?:B/?L|bill of lading))',hblNumber:'(?:HBL|house[ -]?(?:B/?L|bill of lading))',awbNumber:'(?:AWB|air[ -]?waybill)',sbNumber:'(?:SB|shipping bill)',bookingNumber:'booking',containerNumber:'container',invoiceNumber:'invoice',beNumber:'(?:BE|bill of entry)'};
const editable=['mblNumber','hblNumber','awbNumber','bookingNumber','sbNumber','invoiceNumber','beNumber'];
export const norm=v=>String(v??'').trim().toUpperCase();
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const uniq=a=>[...new Set(a)];
const validRef=(field,v)=>field==='containerNumber'?/^[A-Z]{4}\d{7}$/.test(v):field==='awbNumber'?/^\d{3}-?\d{8}$/.test(v):/^[A-Z0-9][A-Z0-9/-]{2,39}$/.test(v)&&/\d/.test(v);
export function extractShipment(row){
 const body=currentText(row.content),text=[/^\s*(?:re|fw|fwd):/i.test(row.subject||'')?'':row.subject||'',body].join('\n');
 const refs={};
 for(const [field,label] of Object.entries(specs)){
  const re=new RegExp('\\b'+label+'(?:\\s+(?:no\\.?|number|ref(?:erence)?))?\\s*(?:[:#=]|\\s)\\s*([A-Z0-9][A-Z0-9/-]{2,39})(?![A-Z0-9/-])','gi');
  const values=uniq([...text.matchAll(re)].map(m=>norm(m[1])).filter(v=>validRef(field,v)));
  if(values.length)refs[field]=values;
 }
 // Bare container identifiers are unambiguous in form, but not necessarily unique in ERP.
 const containers=uniq([...(refs.containerNumber||[]),...[...text.matchAll(/\b[A-Z]{4}\d{7}\b/gi)].map(m=>norm(m[0]))]);
 if(containers.length)refs.containerNumber=containers;
 return {refs,body,limited:!!row.bodyTruncated||!!row.retentionCompactedAt};
}
export function jobValues(job,field){
 const values=field==='jobId'?[job.jobId,job.jobNumber]:field==='containerNumber'?[job.containerNumber,...(job.containers||[]).map(c=>c.containerNumber)]:field==='sbNumber'?[job.sbNumber,...(job.shippingBills||[]).map(s=>s.number)]:[job[field]];
 return uniq(values.map(norm).filter(Boolean));
}
export function matchingJobs(refs,jobs){
 const hits=jobs.filter(j=>Object.entries(refs).some(([k,vs])=>vs.some(v=>jobValues(j,k).includes(v))));
 if(hits.length!==1)return {job:null,reason:hits.length?'Multiple matching jobs':'No exact match'};
 const job=hits[0];
 for(const [k,vs] of Object.entries(refs)){
  const existing=jobValues(job,k);
  if(vs.length!==1||existing.length&&vs.some(v=>!existing.includes(v)))return {job:null,reason:'Multiple or conflicting shipment references'};
 }
 return {job,reason:null};
}
const dateValue=s=>{if(!/^20\d{2}-\d{2}-\d{2}$/.test(s))return null;const n=new Date(s+'T00:00:00Z');return Number.isFinite(+n)&&n.toISOString().slice(0,10)===s?s:null;};
const rules=[
 [/^(?:ETA(?:\s+(?:POD|destination))?|estimated arrival(?: at (?:POD|destination port))?)\s*[:=]\s*(20\d{2}-\d{2}-\d{2})\s*$/i,'eta','arrival'],
 [/^(?:ATD|actual departure|vessel departed)\s*[:=]\s*(20\d{2}-\d{2}-\d{2})\s*$/i,'actual','departure'],
 [/^(?:ETD|estimated departure)\s*[:=]\s*(20\d{2}-\d{2}-\d{2})\s*$/i,'eta','departure'],
 [/^(?:ATA(?:\s+(?:POD|destination))?|actual arrival(?: at (?:POD|destination port))?|vessel arrived at (?:POD|destination port))\s*[:=]\s*(20\d{2}-\d{2}-\d{2})\s*$/i,'actual','arrival'],
 [/^(?:shipped on board|loaded on board)\s*[:=]\s*(20\d{2}-\d{2}-\d{2})\s*$/i,'actual','loaded'],
 [/^(?:gate[ -]?in(?: at terminal)?)\s*[:=]\s*(20\d{2}-\d{2}-\d{2})\s*$/i,'actual','gate']
];
export function propose(row,job,ex,now=Date.now()){
 const fields={};for(const k of editable)if(ex.refs[k]?.length===1&&!jobValues(job,k).length)fields[k]=ex.refs[k][0];
 const events=[],warnings=[];const type=String(job.shipmentType||'').toLowerCase();
 const container=ex.refs.containerNumber?.[0],bucket=(job.containers||[]).find(c=>norm(c.containerNumber)===container);
 const known=container&&jobValues(job,'containerNumber').includes(container);
 const lines=ex.body.split('\n').map(l=>l.trim());
 const recognized=lines.flatMap(l=>rules.flatMap(([re,eventType,kind])=>{const m=l.match(re);return m?[{eventType,kind,date:dateValue(m[1])}]:[];}));
 if(recognized.length){
  if(ex.limited||!known||!['import','export'].includes(type)||/\b(?:cancelled|canceled|not confirmed|tentative|ignore previous|transshipment|provisional)\b/i.test(ex.body))warnings.push('Incomplete or ambiguous status evidence; verify in tracking manually.');
  else for(const r of recognized){
   const cycleStep=r.kind==='arrival'?(type==='import'?'vessel_arrived_pod':'vessel_arrived_destination'):r.kind==='departure'?(type==='import'?null:'vessel_departed'):r.kind==='loaded'?(type==='import'?'shipped_on_board':'shipped_on_board_export'):type==='export'?'gate_in_terminal':null;
   if(!cycleStep||!r.date||(r.eventType==='actual'&&r.date>new Date(now).toISOString().slice(0,10))){warnings.push('Unsupported or invalid milestone date; verify manually.');continue;}
   const old=(bucket?.events||[]).filter(e=>e.cycleStep===cycleStep&&e.eventType===r.eventType);
   const oldActual=(bucket?.events||[]).some(e=>e.cycleStep===cycleStep&&e.eventType==='actual');
   const prior=old[0],priorDate=prior&&(r.eventType==='eta'?prior.eta:prior.actualDeparture);
   const same=priorDate&&new Date(new Date(priorDate).getTime()+19800000).toISOString().slice(0,10)===r.date;
   if(same)continue;
   if(oldActual||old.length>1||old.length&&(r.eventType!=='eta'||!priorDate||!(new Date(row.occurredAt)>new Date(prior.updatedAt||prior.createdAt)))){warnings.push('Existing confirmed, conflicting or newer milestone requires manual review.');continue;}
   events.push({containerNumber:container,cycleStep,eventType:r.eventType,date:r.date,replace:old.length===1});
  }
 }
 if(ex.limited)for(const k of Object.keys(fields))delete fields[k];
 const unique=events.filter((e,_,a)=>a.filter(x=>x.cycleStep===e.cycleStep&&x.eventType===e.eventType).length===1);
 if(unique.length!==events.length)warnings.push('Conflicting or repeated milestone lines; verify manually.');
 return {fields,events:unique,warnings,revision:hash([row._id,row.subject,row.content,row.senderId,row.occurredAt,String(job._id),job.updatedAt,fields,unique])};
}
export function queryRefs(refs){
 const q=[];for(const [field,values] of Object.entries(refs))for(const v of values){
  const escaped=v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),exact=new RegExp('^'+escaped+'$','i');
  for(const path of field==='jobId'?['jobId','jobNumber']:field==='containerNumber'?['containerNumber','containers.containerNumber']:field==='sbNumber'?['sbNumber','shippingBills.number']:[field])q.push({[path]:exact});
 }return q;
}
