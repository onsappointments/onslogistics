import {digest} from "../social/outlook.mjs";
import {getFixture} from "./fixtures.mjs";
// Restrict reply surface to the exact built-in Outlook mock message, not user content.
export function isMockOutlookFixture(row){
 if(!row)return false;
 const branch=row.accountId==="demo@example.invalid"?"LDH":row.accountId==="delhi-demo@example.invalid"?"DEL":null;
 return Boolean(branch&&row.platform==="outlook"&&row.kind==="message"&&row.branch===branch&&row.profile==="outlook:"+branch.toLowerCase()&&
  row.externalId==="demo-inbound-1"&&row.conversationId==="demo-thread-1"&&row._id===digest(["outlook",row.accountId,row.externalId]).slice(0,24)&&
  row.subject==="Test freight quotation enquiry"&&row.senderId==="customer@example.invalid"&&row.replyTo==="customer@example.invalid"&&
  row.content===getFixture("freight").body&&!row.bodyTruncated&&!row.hasAttachment);
}
