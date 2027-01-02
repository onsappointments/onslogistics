import test from "node:test";
import assert from "node:assert/strict";
import {validateAttachments,metadata,replyMime,attachmentMetadata,MAX_UPLOAD,MAX_DOWNLOAD,downloadDisposition} from "../lib/social/outlook-attachments.mjs";
import {prepareCompose,prepareMailReply,sendMail,listMailAttachments,downloadMailAttachment} from "../lib/social/outlook.mjs";
import {canCreateQuote} from "../lib/quotePermissions.mjs";
const env={VERCEL_ENV:"production",OUTLOOK_CRM_ENABLED:"true",OUTLOOK_MAILBOX_LDH:"info@onslog.com"};
const box={address:"info@onslog.com",branch:"LDH",profile:"outlook:ldh"};
const file={name:"invoice.pdf",contentBytes:Buffer.from("test file").toString("base64")};
const row={_id:"abc",platform:"outlook",kind:"message",branch:"LDH",profile:"outlook:ldh",accountId:box.address,conversationId:"thread",externalId:"opaque+/=",senderId:"buyer@example.com",replyTo:"buyer@example.com"};
test("role gating excludes operations even with quote request permission",()=>{
 for(const adminType of ["operations","accounts","IT","reception"])assert(!canCreateQuote({role:"admin",adminType,permissions:["quote:request"]}));
 for(const adminType of ["sales","manager"]) {assert(canCreateQuote({role:"admin",adminType,permissions:["quote:request"]}));assert(!canCreateQuote({role:"admin",adminType,permissions:[]}));}
 assert(canCreateQuote({role:"admin",adminType:"super_admin"}));assert(!canCreateQuote({role:"client",adminType:"super_admin"}));
});
test("validate sizes, filename, type and canonical base64",()=>{
 const result=validateAttachments([file]);assert.equal(result[0].size,9);assert(!("contentBytes" in metadata(result)[0]));
 assert.throws(()=>validateAttachments([{...file,name:"../invoice.pdf"}]));assert.throws(()=>validateAttachments([{...file,name:"x.exe"}]));assert.throws(()=>validateAttachments([{...file,name:"a.constructor"}]));assert.throws(()=>validateAttachments([{...file,contentBytes:"bad!"}]));
 assert.throws(()=>validateAttachments([{...file,contentBytes:Buffer.alloc(MAX_UPLOAD+1).toString("base64")}]));
 assert.equal(validateAttachments([{...file,contentBytes:Buffer.alloc(MAX_UPLOAD).toString("base64")}])[0].size,MAX_UPLOAD);
 assert.throws(()=>validateAttachments(Array(11).fill(file)));
});
test("file bytes change the duplicate key; compose includes Graph file attachments",async()=>{
 const a=prepareCompose(box,"buyer@example.com","Subject","Message",[file]);
 const b=prepareCompose(box,"buyer@example.com","Subject","Message",[{...file,contentBytes:Buffer.from("different").toString("base64")}]);
 assert.notEqual(a.key,b.key);assert.equal(a.key,prepareCompose(box,"buyer@example.com","Subject","Message",[file]).key);
 const result=await sendMail(a,"fixture",async(url,o)=>{assert(url.endsWith("/sendMail"));assert.deepEqual(JSON.parse(o.body).message.attachments,[{"@odata.type":"#microsoft.graph.fileAttachment",name:"invoice.pdf",contentType:"application/pdf",contentBytes:file.contentBytes}]);return new Response(null,{status:202});});
 assert.equal(result.state,"sent");
});
test("MIME reply same sender only, original recipient verified, direct Mail.Send",async()=>{
 assert.throws(()=>prepareMailReply({...row,replyTo:"other@example.com"},"Hello",env,[file]));
 const draft=prepareMailReply(row,"Hello",env,[file]);const mime=Buffer.from(replyMime(draft),"base64").toString();
 assert(mime.includes("To: buyer@example.com"));assert(mime.includes(file.contentBytes));
 let calls=0;const result=await sendMail(draft,"fixture",async(url,o)=>{
  calls++;if(calls===1)return Response.json({id:row.externalId,from:{emailAddress:{address:row.senderId}}});
  assert(url.endsWith("/reply"));assert.equal(o.headers["Content-Type"],"text/plain");assert(Buffer.from(o.body,"base64").toString().includes(file.contentBytes));return new Response(null,{status:202});
 });assert.equal(result.state,"sent");assert.equal(calls,2);
});
test("attachment listing only exposes metadata; raw download scopes Graph path",async()=>{
 const r=await listMailAttachments(row,"fixture",async(url,o)=>{assert(url.includes("/users/info%40onslog.com/messages/opaque%2B%2F%3D/attachments?"));assert(!url.includes("contentBytes"));return Response.json({value:[{id:"file",name:"invoice.pdf",size:42,"@odata.type":"#microsoft.graph.fileAttachment",contentBytes:"hidden"},{id:"ref",name:"link",size:0,"@odata.type":"#microsoft.graph.referenceAttachment"},{id:"large",name:"big.pdf",size:MAX_DOWNLOAD+1,"@odata.type":"#microsoft.graph.fileAttachment"}]});});
 assert(r.files[0].downloadable);assert(!("contentBytes" in r.files[0]));assert(!r.files[1].downloadable);assert(!r.files[2].downloadable);
 const raw=await downloadMailAttachment(row,"id+/=","fixture",async url=>{assert(url.endsWith("/attachments/id%2B%2F%3D/$value"));return new Response("file");});assert.equal(await raw.text(),"file");
 assert(!downloadDisposition("hi\r\n.pdf").includes("\r"));assert.equal(attachmentMetadata([]).length,0);
});
