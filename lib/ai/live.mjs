// Production PA is a local work queue. No email content is sent to any AI provider.
export function productionLocalEnabled(env=process.env){
 return env.VERCEL_ENV==="production"&&env.AI_ASSISTANT_ENABLED==="true"&&env.AI_PROVIDER==="gemini"&&env.AI_PRODUCTION_LOCAL_ENABLED==="true"&&
 env.SOCIAL_CRM_ENABLED==="true"&&env.OUTLOOK_CRM_ENABLED==="true"&&
 [env.AI_LIVE_EMAIL_ENABLED,env.AI_AUTO_SEND_EMAILS,env.AI_AUTO_UPDATE_JOBS,env.AI_BILLING_ALLOWED,env.AI_BACKGROUND_ENABLED].every(v=>v===undefined||v==="false");
}
export function liveMailboxFilter(boxes,userId){
 // An exact granted mailbox scope plus assignment filter; never infer permissions from branch alone.
 if(!boxes.length||!userId)throw Error("Mailbox authorization required.");
 return {platform:"outlook",kind:"message",status:{$in:["new","claimed"]},$and:[
 {$or:boxes.map(m=>({branch:m.branch,profile:m.profile,accountId:m.address}))},
 {$or:[{ownerId:null},{ownerId:userId}]}]};
}
export function prioritizeMail(row,now=Date.now()){
 const subject=String(row.subject||"(No subject)").slice(0,500);
 const t=subject.toLowerCase(),elapsed=now-new Date(row.occurredAt).getTime();
 let priority="P3",reason="Review this imported email.",category="general";
 if(/\b(urgent|demurrage|detention|cut[ -]?off|deadline|customs query|customs hold|cargo hold)\b/i.test(t)){priority="P1";reason="Subject indicates a potentially urgent logistics issue. Verify the actual deadline.";category="urgent";}
 else if(/\b(quote|quotation|rate|freight enquiry|booking|schedule|eta|invoice|packing list|document|shipping instructions|bill of lading)\b/i.test(t)||row.hasAttachment){priority="P2";reason="Shipment, document or commercial follow-up may be needed.";category="followup";}
 else if(/\b(newsletter|digest|unsubscribe|advertisement|promotion)\b/i.test(t)){priority="P4";reason="Likely informational. Verify before dismissing.";}
 return {id:row._id,subject,mailbox:row.accountId,occurredAt:row.occurredAt,assigned:!!row.ownerId,priority,reason,category,
 reminder:priority==="P1"||(priority==="P2"&&elapsed>=7200000)||(priority==="P3"&&elapsed>=86400000)};
}
export const templateIds=Object.freeze(["general","urgent","followup"]);
export const templatePrompts=Object.freeze({
 general:"Draft a generic email acknowledgement for a business correspondence. No customer name, shipment number, price, date, location, promised timeline or claimed status. Ask for any additional relevant information if necessary.",
 urgent:"Draft a generic acknowledgement of a potentially urgent logistics issue. Ask for the applicable deadline and relevant documents/details. Never promise a deadline or claim a status.",
 followup:"Draft a generic logistics follow-up email asking for any missing relevant shipment details and documents. No shipment, customer, price, route, date or status."
});
export const templateText=Object.freeze({
 general:"Thank you for your email. We will review the details. Please share any additional relevant information.",
 urgent:"Thank you for bringing this to our attention. Kindly confirm the applicable deadline and share the relevant details or documents so we can review the matter.",
 followup:"Thank you for your email. Kindly share the relevant shipment details and supporting documents so we can review your request."
});
// Generic workflows (not an email, job, user or customer lookup); UI asks explicitly.
export const checklistTopics=Object.freeze({
 documents:"reviewing a shipment document request",
 quote:"preparing a freight or clearance quotation",
 customs:"reviewing a customs clearance query",
 booking:"confirming a shipment booking",
 payment:"reviewing an outstanding payment",
 status:"verifying a shipment status update",
 deadline:"verifying a shipment operational deadline",
 action:"handling general business correspondence"
});
export const checklistIds=Object.freeze(Object.keys(checklistTopics));
export const checklistPrompt=id=>checklistIds.includes(id)?"Provide a concise generic checklist of three to five practical steps for "+checklistTopics[id]+". Each step should be actionable and avoid assumed customer details, legal claims, prices, dates or promises. This is a generic training example; no actual email or job has been supplied.":null;
