import {validateAttachments,metadata,graphFiles,replyMime,attachmentMetadata} from "./outlook-attachments.mjs";
import {createHash} from "node:crypto";
export const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const email = v => typeof v==="string" && v.length<=254 && /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(v)?v.toLowerCase():"";
const guid = v => typeof v==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const text=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
export function outlookMock(env=process.env){return env.VERCEL_ENV!=="production"&&env.OUTLOOK_CRM_ENABLED==="true"&&env.OUTLOOK_CRM_MOCK==="true";}
export function outlookMailboxes(env=process.env){
 if(env.OUTLOOK_CRM_ENABLED!=="true")return [];
 if(env.VERCEL_ENV!=="production")return outlookMock(env)?[{branch:"LDH",address:"demo@example.invalid",profile:"outlook:ldh"},{branch:"DEL",address:"delhi-demo@example.invalid",profile:"outlook:del"}]:[];
 let list;
 try{list=env.OUTLOOK_MAILBOXES_JSON?JSON.parse(env.OUTLOOK_MAILBOXES_JSON):[{branch:"LDH",address:env.OUTLOOK_MAILBOX_LDH},{branch:"DEL",address:env.OUTLOOK_MAILBOX_DEL}].filter(m=>m.address);}catch{return [];}
 if(!Array.isArray(list)||list.length>500)return [];
 const boxes=list.map(m=>({branch:m?.branch,address:email(m?.address)}));
 if(boxes.some(m=>!["LDH","DEL"].includes(m.branch)||!m.address||!m.address.endsWith("@onslog.com"))||new Set(boxes.map(m=>m.address)).size!==boxes.length)return [];
 return boxes.map(m=>({...m,profile:"outlook:"+m.branch.toLowerCase()}));
}
export function allowedMailboxes(actor,env=process.env){
 if(actor?.user?.role!=="admin")return [];
 return outlookMailboxes(env).flatMap(m=>{
  if(actor.user.adminType==="super_admin")return [{...m,read:true,send:true,manage:true}];
  const grant=actor.mailGrants?.find(g=>g.address===m.address&&g.read===true);
  return grant?[{...m,read:true,send:grant.send===true,manage:actor.user.adminType==="manager"&&grant.manage===true}]:[];
 });
}
export function mayGrant(actor,mailbox,target,rights){
 if(!target||target.role!=="admin"||String(target._id)===String(actor?.user?._id)||target.adminType==="super_admin")return false;
 if(!mailbox||!rights||typeof rights.read!=="boolean"||typeof rights.send!=="boolean"||typeof rights.manage!=="boolean"||(!rights.read&&(rights.send||rights.manage)))return false;
 if(actor.user.adminType==="super_admin")return !rights.manage||target.adminType==="manager";
 return actor.user.adminType==="manager"&&mailbox.manage===true&&target.adminType!=="manager"&&!rights.manage&&(!rights.send||mailbox.send===true);
}
export function mailboxFor(row,env=process.env){return outlookMailboxes(env).find(m=>m.branch===row?.branch&&m.profile===row.profile&&m.address===row.accountId);}
export function emailThread(row,env=process.env){
 if(row?.platform!=="outlook"||row.kind!=="message"||!mailboxFor(row,env)||!row.conversationId)return null;
 return {branch:row.branch,profile:row.profile,platform:"outlook",accountId:row.accountId,kind:"message",conversationId:row.conversationId};
}
export function outlookOutbound(env=process.env){
 return env.VERCEL_ENV==="production"&&env.OUTLOOK_CRM_ENABLED==="true"&&env.OUTLOOK_CRM_OUTBOUND_ENABLED==="true"&&guid(env.OUTLOOK_TENANT_ID)&&guid(env.OUTLOOK_CLIENT_ID)&&Boolean(env.OUTLOOK_CLIENT_SECRET);
}
export function replyRecipient(m){
 const list=m?.replyTo;
 if(list!=null&&!Array.isArray(list))return "";
 if(list?.length)return list.length===1?email(list[0]?.emailAddress?.address):"";
 return email(m?.from?.emailAddress?.address);
}
export function normalizeMail(mailbox,m,now=Date.now()){
 const sender=email(m?.from?.emailAddress?.address);
 const id=text(m?.id,1500),conversationId=text(m?.conversationId,1500);
 const at=Date.parse(m?.receivedDateTime);
 if(!sender||sender===mailbox.address||!id||id!==m.id||!conversationId||conversationId!==m.conversationId||m.isDraft||!Number.isFinite(at)||at>now+60000)return null;
 // Never store or render untrusted HTML or fetch remote images.
 const plain=m.body?.contentType?.toLowerCase()==="text";
 const raw=plain?m.body?.content:m.bodyPreview;
 const content=text(raw,20000);
 const key=digest(["outlook",mailbox.address,id]);
 return {_id:key.slice(0,24),key,profile:mailbox.profile,branch:mailbox.branch,platform:"outlook",kind:"message",externalId:id,accountId:mailbox.address,senderId:sender,senderName:text(m.from.emailAddress.name,500)||sender,subject:text(m.subject,500)||"(No subject)",conversationId,replyTo:replyRecipient(m),content,bodyTruncated:!plain||typeof raw!=="string"||raw.length>20000,hasAttachment:!!m.hasAttachments,occurredAt:new Date(at)};
}
export function mailReplyOptions(row,latest,actor,env=process.env){
 if(!emailThread(row,env)||!allowedMailboxes(actor,env).some(m=>m.address===row.accountId&&m.send))return {modes:[],reason:"Outlook mailbox not available."};
 if(String(row.ownerId)!==String(actor.user._id)||!["claimed","converted"].includes(row.status))return {modes:[],reason:"Claim the email before replying."};
 if(row._id!==latest?._id)return {modes:[],reason:"Open the latest email in the thread to reply."};
 if(!email(row.replyTo)||row.replyTo===row.accountId)return {modes:[],reason:"Reply recipient is ambiguous; use Outlook directly."};
 if(!outlookMock(env)&&!outlookOutbound(env))return {modes:[],reason:"Outlook sending is disabled."};
 return {modes:["email"],reason:"",mock:outlookMock(env),recipient:row.replyTo};
}
export function prepareMailReply(row,message,env=process.env,files){
 const thread=emailThread(row,env);const content=text(message,10000);
 if(!thread||!content||typeof message!=="string"||message.length>10000||!email(row.replyTo))throw Error("Invalid email reply.");
 const attachments=validateAttachments(files);
 if(attachments.length&&row.replyTo!==row.senderId)throw Error("For this sender/reply-to mismatch, use Outlook directly to reply with attachments.");
 return {key:digest([thread,row._id,"email",content,...(attachments.length?[metadata(attachments)]:[])]),content,mailbox:row.accountId,messageId:row.externalId,recipient:row.replyTo,sender:row.senderId,subject:row.subject,attachments};
}
export function prepareCompose(mailbox,recipient,subject,message,files){
 const to=email(recipient),title=text(subject,300),content=text(message,10000);
 if(!to||!title||!content||subject.length>300||message.length>10000||/[\r\n]/.test(subject))throw Error("Enter one valid recipient, subject and message.");
 const attachments=validateAttachments(files);
 return {key:digest([mailbox.address,"compose",to,title,content,...(attachments.length?[metadata(attachments)]:[])]),mailbox:mailbox.address,recipient:to,subject:title,content,attachments};
}
const GRAPH="https://graph.microsoft.com/v1.0";
const headers={Prefer:'IdType="ImmutableId", outlook.body-content-type="text"'};
const userPath=address=>"/users/"+encodeURIComponent(address);
export async function graphToken(env=process.env,fetcher=fetch){
 if(env.VERCEL_ENV!=="production"||!guid(env.OUTLOOK_TENANT_ID)||!guid(env.OUTLOOK_CLIENT_ID)||!env.OUTLOOK_CLIENT_SECRET)throw Error("Outlook credentials not configured.");
 const res=await fetcher("https://login.microsoftonline.com/"+env.OUTLOOK_TENANT_ID+"/oauth2/v2.0/token",{
 method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:env.OUTLOOK_CLIENT_ID,client_secret:env.OUTLOOK_CLIENT_SECRET,scope:"https://graph.microsoft.com/.default",grant_type:"client_credentials"}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error("Microsoft authentication failed ("+res.status+")");
 const data=await res.json();if(typeof data.access_token!=="string")throw Error("Microsoft access token unavailable.");return data.access_token;
}
async function graph(path,token,fetcher=fetch,body,prefer){
 const url=GRAPH+path;return fetcher(url,{method:body?"POST":"GET",headers:{...headers,...(prefer?{Prefer:prefer}:{}),Authorization:"Bearer "+token,...(body?{"Content-Type":typeof body==="string"?"text/plain":"application/json"}:{})},...(body?{body:typeof body==="string"?body:JSON.stringify(body)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
}
export async function readInbox(mailbox,token,fetcher=fetch){
 const params=new URLSearchParams({"$top":"30","$orderby":"receivedDateTime desc","$select":"id,conversationId,subject,from,replyTo,receivedDateTime,body,bodyPreview,hasAttachments,isDraft"});
 const res=await graph(userPath(mailbox.address)+"/mailFolders/inbox/messages?"+params,token,fetcher);
 if(!res.ok)throw Error("Microsoft inbox read failed ("+res.status+")");
 const body=await res.json();if(!Array.isArray(body.value))throw Error("Unexpected inbox response.");
 return {rows:body.value.map(m=>normalizeMail(mailbox,m)).filter(Boolean),scanned:body.value.length,truncated:!!body["@odata.nextLink"]};
}
export async function sendMail(prepared,token,fetcher=fetch){
 try{
   let path,body;
   if(prepared.messageId){
     path=userPath(prepared.mailbox)+"/messages/"+encodeURIComponent(prepared.messageId);
     // Reverify recipient against live original message; never allow arbitrary browser-supplied reply recipients.
     const check=await graph(path+"?"+new URLSearchParams({"$select":"id,from,replyTo,isDraft"}),token,fetcher);
     if(!check.ok)return {state:"rejected",providerStatus:check.status};
     const original=await check.json();
     if(original.id!==prepared.messageId||original.isDraft||email(original.from?.emailAddress?.address)!==prepared.sender||replyRecipient(original)!==prepared.recipient)return {state:"rejected"};
     path+="/reply";body=prepared.attachments?.length?replyMime(prepared):{message:{body:{contentType:"Text",content:prepared.content}}};
   }else{
     path=userPath(prepared.mailbox)+"/sendMail";body={message:{subject:prepared.subject,body:{contentType:"Text",content:prepared.content},toRecipients:[{emailAddress:{address:prepared.recipient}}],...(prepared.attachments?.length?{attachments:graphFiles(prepared.attachments)}:{})},saveToSentItems:true};
   }
   const res=await graph(path,token,fetcher,body);
   if(res.status===202)return {state:"sent",providerStatus:202};
   if([400,401,403,404,429].includes(res.status))return {state:"rejected",providerStatus:res.status};
   return {state:"unknown",providerStatus:res.status};
 }catch{return {state:"unknown"};}
}


export async function listMailAttachments(row,token,fetcher=fetch){
 const path=userPath(row.accountId)+"/messages/"+encodeURIComponent(row.externalId)+"/attachments?"+new URLSearchParams({"$select":"id,name,size,isInline,contentType","$top":"100"});
 const res=await graph(path,token,fetcher);if(!res.ok)throw Error("Attachment list unavailable ("+res.status+").");
 const data=await res.json();return {files:attachmentMetadata(data.value),truncated:!!data["@odata.nextLink"]||data.value.length>100};
}
export async function downloadMailAttachment(row,id,token,fetcher=fetch){
 return graph(userPath(row.accountId)+"/messages/"+encodeURIComponent(row.externalId)+"/attachments/"+encodeURIComponent(id)+"/$value",token,fetcher);
}


async function boundedBody(res,max){
 if(!res.ok||!res.body||Number(res.headers.get("content-length"))>max)throw Error("Mail content unavailable ("+res.status+").");
 const reader=res.body.getReader();let total=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max)throw Error("Mail content exceeds display limit");chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks,total);
}
export async function fetchMailBody(row,token,fetcher=fetch){
 const path=userPath(row.accountId)+"/messages/"+encodeURIComponent(row.externalId)+"?"+new URLSearchParams({"$select":"id,body"});
 const res=await graph(path,token,fetcher,undefined,'IdType="ImmutableId", outlook.body-content-type="html"');
 const data=JSON.parse((await boundedBody(res,1000000)).toString("utf8"));
 if(data.id!==row.externalId||typeof data.body?.content!=="string")throw Error("Original mail unavailable");
 return {type:String(data.body.contentType).toLowerCase(),content:data.body.content};
}
export async function fetchInlineMailImages(row,token,cids,fetcher=fetch){
 if(!cids.length)return {};
 const path=userPath(row.accountId)+"/messages/"+encodeURIComponent(row.externalId)+"/attachments?"+new URLSearchParams({"$select":"id,contentId,isInline,contentType,size","$top":"100"});
 const response=await graph(path,token,fetcher);
 const data=JSON.parse((await boundedBody(response,200000)).toString("utf8"));
 if(!Array.isArray(data.value))return {};
 const result=Object.create(null),selected=new Set(),tasks=[];let total=0;
 for(const file of data.value.slice(0,100)){
  const cid=String(file.contentId||"").replace(/^<|>$/g,"").toLowerCase(),type=String(file.contentType||"").toLowerCase();
  if(!cids.includes(cid)||selected.has(cid)||file["@odata.type"]!=="#microsoft.graph.fileAttachment"||!file.isInline||!/^image\/(png|jpeg|gif|webp)$/.test(type)||!Number.isSafeInteger(file.size)||file.size<1||file.size>250000||total+file.size>350000||typeof file.id!=="string"||file.id.length>2000)continue;
  selected.add(cid);total+=file.size;
  tasks.push((async()=>{try{const bytes=await boundedBody(await downloadMailAttachment(row,file.id,token,fetcher),file.size);result[cid]="data:"+type+";base64,"+bytes.toString("base64");}catch{}})());
  if(total>=350000||tasks.length>=5)break;
 }
 await Promise.all(tasks);
 return result;
}


// Historical results are metadata only until explicitly selected. Never follow an
// arbitrary host/path supplied by the client, even with a valid Graph token.
const historySelect="id,conversationId,subject,from,replyTo,receivedDateTime,bodyPreview,hasAttachments,isDraft";
export async function readMailHistory(mailbox,token,range,nextLink,fetcher=fetch){
 const path=userPath(mailbox.address)+"/messages";
 const filter="receivedDateTime ge "+range.start+" and receivedDateTime lt "+range.end;
 let requestPath=path+"?"+new URLSearchParams({"$top":"30","$orderby":"receivedDateTime desc","$filter":filter,"$select":historySelect});
 if(nextLink){
  const u=new URL(nextLink);
  if(u.origin!=="https://graph.microsoft.com"||u.username||u.password||u.hash||decodeURIComponent(u.pathname)!==decodeURIComponent("/v1.0"+path))throw Error("Invalid history continuation");
  requestPath=u.pathname.slice(5)+u.search;
 }
 const data=JSON.parse((await boundedBody(await graph(requestPath,token,fetcher),300000)).toString("utf8"));
 if(!Array.isArray(data.value))throw Error("Unexpected mailbox response");
 const rows=data.value.slice(0,30).map(m=>normalizeMail(mailbox,m)).filter(r=>r&&r.occurredAt>=new Date(range.start)&&r.occurredAt<new Date(range.end));
 return {rows,nextLink:typeof data["@odata.nextLink"]==="string"?data["@odata.nextLink"]:null};
}
export async function readHistoricalMail(mailbox,token,id,fetcher=fetch){
 if(typeof id!=="string"||!id||id.length>1500||/[\s\u0000-\u001f]/.test(id))throw Error("Invalid message identifier");
 const path=userPath(mailbox.address)+"/messages/"+encodeURIComponent(id)+"?"+new URLSearchParams({"$select":historySelect});
 const m=JSON.parse((await boundedBody(await graph(path,token,fetcher),100000)).toString("utf8"));
 if(m.id!==id)throw Error("Message unavailable");
 return normalizeMail(mailbox,m);
}
