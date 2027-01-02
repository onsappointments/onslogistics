import {templateIds,templatePrompts,templateText,checklistIds,checklistPrompt} from "./live.mjs";
// These immutable, invented examples are the ONLY content that may leave the ERP.
// Never populate any of these inputs from a request, mailbox, job, profile or database.
export const fixtures=Object.freeze([
 Object.freeze({id:"cutoff",subject:"Synthetic customs cutoff",body:"Please confirm the missing packing list before the customs submission cutoff in 8 hours. Reference DEMO-001.",action:"documents",title:"Obtain missing packing list",priority:"P1",hours:8,reply:"Thank you for the update. We will review the pending packing list and confirm once it is available. Please share the document if available."}),
 Object.freeze({id:"freight",subject:"Synthetic freight enquiry",body:"Please quote customs clearance for one container from Shanghai to Ludhiana.",action:"quotation",title:"Prepare customs clearance quotation",priority:"P2",hours:null,reply:"Thank you for your enquiry. Please share the shipment documents and container details so we can prepare a quotation."}),
 Object.freeze({id:"schedule",subject:"Synthetic vessel update",body:"Please check the revised vessel schedule for DEMO-002 and confirm the current ETA.",action:"followup",title:"Verify revised vessel schedule",priority:"P2",hours:null,reply:"Thank you for the update. We will verify the latest vessel schedule and share the confirmed ETA."}),
 Object.freeze({id:"newsletter",subject:"Synthetic general newsletter",body:"This is a general logistics newsletter for information only. No action required.",action:"none",title:"",priority:"P4",hours:null,reply:"Thank you for sharing the update."})
]);
export const tones=Object.freeze(["professional","concise","friendly"]);
export const questions=Object.freeze(["priorities","pending-documents","shipment-update"]);
export const documentFixture="SYNTHETIC TRAINING DOCUMENT — Job DEMO-001; Booking DEMO-BKG-001; Invoice DEMO-INV-001; Port of loading Shanghai; Port of discharge Mundra; Gross weight 1200 kg; Packages 24.";
export const jobFixture=Object.freeze({jobId:"DEMO-001",bookingNumber:"DEMO-BKG-001",invoiceNumber:null,portOfLoading:null,portOfDischarge:null,grossWeight:null,pkgs:null});
const expectedFields=Object.freeze({jobId:"DEMO-001",bookingNumber:"DEMO-BKG-001",invoiceNumber:"DEMO-INV-001",portOfLoading:"Shanghai",portOfDischarge:"Mundra",grossWeight:"1200 kg",pkgs:"24"});
export const getFixture=id=>fixtures.find(x=>x.id===id);
const strictKeys=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function validateAnalysis(value){
 if(!strictKeys(value,["items"])||!Array.isArray(value.items)||value.items.length!==fixtures.length)throw Error("Invalid analysis.");
 const seen=new Set();
 for(const item of value.items){
  const f=getFixture(item?.id);
  if(!strictKeys(item,["id","action","evidence"])||!f||seen.has(f.id)||!["documents","quotation","followup","none"].includes(item.action)||typeof item.evidence!=="string"||item.evidence.length<8||item.evidence.length>300||!f.body.includes(item.evidence))throw Error("Invalid analysis evidence.");
  seen.add(f.id);
 }
 // Misclassifications are exposed as review-required, not trusted for task creation.
 return value.items.map(item=>({...item,needsReview:item.action!==getFixture(item.id).action}));
}
export function validateExtraction(value){
 const keys=Object.keys(expectedFields);
 if(!strictKeys(value,keys)||keys.some(k=>value[k]!==null&&(typeof value[k]!=="string"||value[k].length>120)))throw Error("Invalid document extraction.");
 const valid=keys.every(k=>value[k]===expectedFields[k]);
 const matched=value.jobId===jobFixture.jobId&&value.bookingNumber===jobFixture.bookingNumber;
 return {matched,needsReview:!valid,fields:keys.filter(k=>!["jobId","bookingNumber"].includes(k)).map(k=>({field:k,current:jobFixture[k],proposed:value[k],verified:value[k]===expectedFields[k]}))};
}
export function mockResult(operation,id){
 if(operation==="template"&&templateIds.includes(id))return {text:templateText[id]};
 if(operation==="checklist"&&checklistIds.includes(id))return {text:"1. Verify the original request and deadline.\n2. Confirm missing information with the responsible person.\n3. Record the next action and follow-up date."};
 if(operation==="analyze")return {items:fixtures.map(f=>({id:f.id,action:f.action,evidence:f.body}))};
 if(operation==="reply")return {text:getFixture(id).reply};
 if(operation==="extract")return {...expectedFields};
 if(operation==="chat")return {text:{priorities:"Obtain the missing packing list first: the synthetic customs cutoff is in 8 hours. Then prepare the quotation and verify the vessel schedule.","pending-documents":"The synthetic packing list is pending for DEMO-001.","shipment-update":"The revised ETA has not been verified for DEMO-002; check the latest vessel schedule."}[id]};
 throw Error("Invalid operation.");
}
const string={type:"string"};
export function providerInput(operation,id,tone){
 if(operation==="template"&&templateIds.includes(id))return {prompt:templatePrompts[id],schema:{type:"object",properties:{text:string},required:["text"]}};
 if(operation==="checklist"&&checklistIds.includes(id))return {prompt:checklistPrompt(id),schema:{type:"object",properties:{text:string},required:["text"]}};
 if(operation==="analyze")return {prompt:"Classify each invented email: "+JSON.stringify(fixtures.map(({id,subject,body})=>({id,subject,body})))+". Return each id once, action documents, quotation, followup, or none, and a verbatim evidence excerpt from that body.",schema:{type:"object",properties:{items:{type:"array",items:{type:"object",properties:{id:string,action:{type:"string",enum:["documents","quotation","followup","none"]},evidence:string},required:["id","action","evidence"]}}},required:["items"]}};
 if(operation==="extract")return {prompt:"Extract only the exact values from this entirely fictitious document. Use null for missing: "+documentFixture,schema:{type:"object",properties:Object.fromEntries(Object.keys(expectedFields).map(k=>[k,{type:"string",nullable:true}])),required:Object.keys(expectedFields)}};
 if(operation==="reply"&&getFixture(id)&&tones.includes(tone))return {prompt:"Draft a "+tone+" reply for this synthetic email. Request missing information; no invented status, prices or promises. "+getFixture(id).body,schema:{type:"object",properties:{text:string},required:["text"]}};
 if(operation==="chat"&&questions.includes(id))return {prompt:"Answer the fixed demo question "+id+" using only these invented emails; acknowledge uncertainty: "+JSON.stringify(fixtures.map(({subject,body})=>({subject,body}))),schema:{type:"object",properties:{text:string},required:["text"]}};
 throw Error("Unsupported synthetic operation.");
}
export function validatedResult(operation,value){
 if(operation==="analyze")return validateAnalysis(value);
 if(operation==="extract")return validateExtraction(value);
 if(!strictKeys(value,["text"])||typeof value.text!=="string"||!value.text.trim()||value.text.length>2500)throw Error("Invalid generated text.");
 return {text:value.text.trim()};
}
