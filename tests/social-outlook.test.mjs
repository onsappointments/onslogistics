import test from "node:test";
import assert from "node:assert/strict";
import {outlookMailboxes,allowedMailboxes,emailThread,normalizeMail,mailReplyOptions,prepareMailReply,prepareCompose,graphToken,readInbox,sendMail,outlookOutbound,outlookMock} from "../lib/social/outlook.mjs";
const env={VERCEL_ENV:"production",OUTLOOK_CRM_ENABLED:"true",OUTLOOK_CRM_OUTBOUND_ENABLED:"true",OUTLOOK_MAILBOX_LDH:"info@onslog.com",OUTLOOK_MAILBOX_DEL:"delhi@example.com",OUTLOOK_TENANT_ID:"00000000-0000-0000-0000-000000000001",OUTLOOK_CLIENT_ID:"00000000-0000-0000-0000-000000000002",OUTLOOK_CLIENT_SECRET:"fixture-secret"};
const box=outlookMailboxes(env)[0];
const actor={user:{_id:"employee",role:"admin",adminType:"sales",permissions:["social:outlook","social:ldh"]},branches:["LDH"]};
const raw={id:"opaque=/+id",conversationId:"thread",subject:"Freight enquiry",from:{emailAddress:{address:"buyer@example.com",name:"Buyer"}},replyTo:[{emailAddress:{address:"reply@example.com"}}],receivedDateTime:new Date().toISOString(),body:{contentType:"text",content:"Please quote"},hasAttachments:true};
const row={...normalizeMail(box,raw),ownerId:"employee",status:"claimed"};
test("mailbox isolation, permission and default off",()=>{
 assert.deepEqual(outlookMailboxes({}),[]);assert(!outlookOutbound({...env,VERCEL_ENV:"preview"}));
 assert.deepEqual(outlookMailboxes({...env,VERCEL_ENV:"preview"}),[]);
 assert.equal(outlookMailboxes({...env,VERCEL_ENV:"preview",OUTLOOK_CRM_MOCK:"true"})[0].address,"demo@example.invalid");
 assert(!outlookMock({...env,OUTLOOK_CRM_MOCK:"true"}));
 assert.equal(allowedMailboxes(actor,env).length,1);
 assert.equal(allowedMailboxes({...actor,user:{...actor.user,permissions:["social:ldh"]}},env).length,0);
 assert.equal(outlookMailboxes({...env,OUTLOOK_MAILBOX_DEL:env.OUTLOOK_MAILBOX_LDH}).length,0);
 assert.equal(emailThread({...row,accountId:"wrong@example.com"},env),null);
});
test("immutable message dedup, mailbox scope, plain text only",()=>{
 assert.equal(row.subject,"Freight enquiry");assert.equal(row.content,"Please quote");
 assert.equal(row.replyTo,"reply@example.com");assert(row.hasAttachment);
 assert.equal(normalizeMail(box,raw).key,row.key);
 assert.notEqual(normalizeMail(outlookMailboxes(env)[1],raw).key,row.key);
 assert.equal(normalizeMail(box,{...raw,from:{emailAddress:{address:box.address}}}),null);
 assert.equal(normalizeMail(box,{...raw,body:{contentType:"html",content:"<script>bad</script>"},bodyPreview:"Safe"}).content,"Safe");
 assert(normalizeMail(box,{...raw,body:{contentType:"html",content:"bad"}}).bodyTruncated);
});
test("reply permission, ownership, mailbox, recipient and latest message",()=>{
 assert.equal(mailReplyOptions(row,row,actor,env).recipient,"reply@example.com");
 assert.deepEqual(mailReplyOptions({...row,ownerId:"other"},row,actor,env).modes,[]);
 assert.deepEqual(mailReplyOptions(row,{...row,_id:"newer"},actor,env).modes,[]);
 assert.deepEqual(mailReplyOptions({...row,replyTo:""},row,actor,env).modes,[]);
 assert.deepEqual(mailReplyOptions(row,row,actor,{...env,OUTLOOK_CRM_OUTBOUND_ENABLED:"false"}).modes,[]);
 assert.equal(normalizeMail(box,{...raw,replyTo:[...raw.replyTo,...raw.replyTo]}).replyTo,"");
 assert.equal(prepareMailReply(row,"Hello",env).key,prepareMailReply(row,"Hello",env).key);
 assert.throws(()=>prepareCompose(box,"a@example.com,b@example.com","subject","message"));
});
test("Graph read uses immutable ID and plaintext, client credentials mock only",async()=>{
 const token=await graphToken(env,async(url,o)=>{assert(url.startsWith("https://login.microsoftonline.com/"));assert.equal(o.body.get("grant_type"),"client_credentials");return Response.json({access_token:"fixture-token"});});
 assert.equal(token,"fixture-token");
 await assert.rejects(()=>graphToken({...env,VERCEL_ENV:"preview"},()=>{throw Error("must not call");}));
 const r=await readInbox(box,token,async(url,o)=>{assert(url.startsWith("https://graph.microsoft.com/v1.0/users/info%40onslog.com/mailFolders/inbox/messages?"));assert(o.headers.Prefer.includes("ImmutableId"));return Response.json({value:[raw],"@odata.nextLink":"ignored"});});
 assert.equal(r.rows.length,1);assert(r.truncated);
});
test("Graph reply verifies original recipient and accepts 202 without assuming delivery",async()=>{
 let calls=0;const reply=prepareMailReply(row,"Hello",env);
 const result=await sendMail(reply,"fixture",async(url,o)=>{
  calls++;assert(url.includes("opaque%3D%2F%2Bid"));
  if(calls===1){assert.equal(o.method,"GET");return Response.json(raw);}
  assert(url.endsWith("/reply"));assert.deepEqual(JSON.parse(o.body),{message:{body:{contentType:"Text",content:"Hello"}}});return new Response(null,{status:202});
 });
 assert.equal(calls,2);assert.deepEqual(result,{state:"sent",providerStatus:202});
 calls=0;assert.equal((await sendMail(reply,"fixture",async()=>{calls++;return Response.json({...raw,replyTo:[{emailAddress:{address:"other@example.com"}}]});})).state,"rejected");assert.equal(calls,1);
});
test("manual new email to one recipient, timeout unknown, rejection",async()=>{
 const draft=prepareCompose(box,"buyer@example.com","Freight","Hello");
 const out=await sendMail(draft,"fixture",async(url,o)=>{assert(url.endsWith("/sendMail"));assert.equal(JSON.parse(o.body).message.toRecipients.length,1);assert(JSON.parse(o.body).saveToSentItems);return new Response(null,{status:202});});
 assert.equal(out.state,"sent");assert.equal((await sendMail(draft,"fixture",async()=>new Response(null,{status:403}))).state,"rejected");assert.equal((await sendMail(draft,"fixture",async()=>{throw Error("timeout");})).state,"unknown");
});
