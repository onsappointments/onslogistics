import test from "node:test";
import assert from "node:assert/strict";
import {retentionPolicy,retentionFilter,compactUpdate,historyRange,previewRow,usageLevel} from "../lib/social/mail-retention.mjs";
import {readMailHistory,readHistoricalMail} from "../lib/social/outlook.mjs";
const now=new Date("2027-01-02T00:00:00Z");
const mailbox={address:"info@onslog.com",branch:"LDH",profile:"outlook:ldh"};
const message={id:"immutable-abc",conversationId:"thread-1",subject:"Old quotation",from:{emailAddress:{address:"client@example.com"}},receivedDateTime:"2026-12-15T10:00:00.000Z",bodyPreview:"Freight details",hasAttachments:true};
test("production compaction explicitly enabled; safe default and restricted ages",()=>{
 assert.deepEqual(retentionPolicy({}),{enabled:false,days:90,budgetMiB:null});
 const env={VERCEL_ENV:"production",OUTLOOK_CRM_ENABLED:"true",OUTLOOK_CRM_RETENTION_ENABLED:"true",OUTLOOK_CRM_RETENTION_DAYS:"180",OUTLOOK_CRM_DB_BUDGET_MIB:"512"};
 assert.deepEqual(retentionPolicy(env),{enabled:true,days:180,budgetMiB:512});
 assert.equal(retentionPolicy({...env,VERCEL_ENV:"preview"}).enabled,false);
 assert.equal(retentionPolicy({...env,OUTLOOK_CRM_RETENTION_DAYS:"0"}).days,90);
 assert.equal(retentionPolicy({...env,OUTLOOK_CRM_RETENTION_DAYS:"0"}).enabled,false);
});
test("compaction preserves active/owned, converting, reply locks and quote-linked rows",()=>{
 const f=retentionFilter({days:90},now);assert.equal(f.platform,"outlook");assert.deepEqual(f.status.$in,["new","dismissed"]);assert.equal(f.ownerId,null);assert.equal(f.quoteId,null);assert.deepEqual(f.replyLock.$in,[null,""]);assert.equal(f.retentionCompactedAt,null);assert.equal(f.occurredAt.$lt.toISOString(),"2026-10-04T00:00:00.000Z");
 assert.equal(new RegExp(f.content.$regex).test("a\n".repeat(257)),true);
 const [stage]=compactUpdate(now);assert.deepEqual(Object.keys(stage.$set).sort(),["bodyTruncated","content","retentionCompactedAt"]);assert.deepEqual(stage.$set.content,{$substrCP:["$content",0,512]});
});
test("history date ranges validate calendar and bounded window",()=>{
 assert.deepEqual(historyRange("2026-12-01","2026-12-31",now),{start:"2026-12-01T00:00:00.000Z",end:"2027-01-01T00:00:00.000Z"});
 for(const [a,b] of [["2026-02-30","2026-03-01"],["2026-12-02","2026-12-01"],["2026-11-01","2026-12-31"],["2027-01-01","2027-01-03"],["x","2026-12-31"]])assert.throws(()=>historyRange(a,b,now));
});
test("preview truncation preserves metadata; budget warning is not fabricated",()=>{
 const row=previewRow({_id:"a",content:"😀".repeat(600),quoteId:"q"});assert.equal(Array.from(row.content).length,512);assert.equal(row.quoteId,"q");assert.equal(row.bodyTruncated,true);
 assert.equal(usageLevel(null,512).percent,null);assert.equal(usageLevel(80*1048576,100).level,"warning");assert.equal(usageLevel(95*1048576,100).level,"critical");
});
test("Graph history lists only selected metadata, filters dates, excludes drafts and outgoing",async()=>{
 const range=historyRange("2026-12-01","2026-12-31",now);
 const next="https://graph.microsoft.com/v1.0/users/info%40onslog.com/messages?$skiptoken=abc";
 const fetcher=async(url,options)=>{const u=new URL(url);assert.equal(u.pathname,"/v1.0/users/info%40onslog.com/messages");assert.match(u.searchParams.get("$filter"),/receivedDateTime ge 2026-12-01/);assert.equal(u.searchParams.get("$top"),"30");assert.ok(!u.searchParams.get("$select").split(",").includes("body"));assert.match(options.headers.Prefer,/ImmutableId/);return Response.json({value:[message,{...message,id:"outgoing",from:{emailAddress:{address:mailbox.address}}},{...message,id:"draft",isDraft:true},{...message,id:"outside",receivedDateTime:"2026-11-15T00:00:00Z"}],"@odata.nextLink":next});};
 const result=await readMailHistory(mailbox,"token",range,null,fetcher);assert.equal(result.rows.length,1);assert.equal(result.nextLink,next);assert.equal(result.rows[0].bodyTruncated,true);
 await readMailHistory(mailbox,"token",range,next,async url=>{assert.equal(url,next);return Response.json({value:[message]});});
 let called=false;const bad=async()=>{called=true;throw Error("must not call");};
 await assert.rejects(readMailHistory(mailbox,"token",range,"https://evil.example/v1.0/users/info%40onslog.com/messages",bad));
 await assert.rejects(readMailHistory(mailbox,"token",range,"https://graph.microsoft.com/v1.0/users/accounts%40onslog.com/messages",bad));assert.equal(called,false);
});
test("open history obtains only requested immutable ID from assigned mailbox; no full body",async()=>{
 const row=await readHistoricalMail(mailbox,"token",message.id,async(url,o)=>{assert.match(url,/users\/info%40onslog.com\/messages\/immutable-abc/);assert.ok(!new URL(url).searchParams.get("$select").split(",").includes("body"));assert.match(o.headers.Prefer,/ImmutableId/);return Response.json(message);});
 assert.equal(row.externalId,message.id);assert.equal(row.accountId,mailbox.address);assert.equal(row.bodyTruncated,true);
 await assert.rejects(readHistoricalMail(mailbox,"token",message.id,async()=>Response.json({...message,id:"other"})));
});
