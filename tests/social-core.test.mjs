import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {normalizeWebhook,normalizeComment,verifySignature,branchesFor,canConvert,allowedQuoteFields} from "../lib/social/core.mjs";
const event={event:"dm_received",profile_username:"ons-delhi-ncr",platform:"facebook",account_id:"1473054269235582",sender:{id:"123",name:"Test"},message:{id:"test-message",text:"Need freight"},timestamp:1792529472000};
test("signature raw body, freshness and tamper protection",()=>{
 const raw=Buffer.from(JSON.stringify(event)), now=Date.now(), ts=String(Math.floor(now/1000)), secret="fixture";
 const sig="sha256="+createHmac("sha256",secret).update(ts+".").update(raw).digest("hex");
 assert(verifySignature(raw,ts,sig,secret,now));
 assert(!verifySignature(Buffer.from("{}"),ts,sig,secret,now));
 assert(!verifySignature(raw,ts,sig,secret,now+301000));
 assert(!verifySignature(raw,ts,"sha256=no",secret,now));
});
test("both profiles, supported platforms, unknown and mismatched accounts",()=>{
 assert.equal(normalizeWebhook(event).branch,"DEL");
 assert.equal(normalizeWebhook({...event,profile_username:"default",account_id:"103442252201452"}).branch,"LDH");
 assert.equal(normalizeWebhook({...event,profile_username:"default"}),null);
 assert.equal(normalizeWebhook({...event,platform:"youtube"}),null);
 assert.equal(normalizeWebhook({...event,test:true}),null);
 assert.equal(normalizeWebhook({...event,profile_username:"__proto__"}),null);
});
test("provider event retries and comment poll have stable identifiers",()=>{
 assert.equal(normalizeWebhook(event)._id,normalizeWebhook({...event,created_at:"2027-01-01"})._id);
 const c={id:"comment",text:"Enquiry",user:{id:"person",name:"Customer"}};
 const polled=normalizeComment("default","103442252201452_123",c);
 const pushed=normalizeWebhook({event:"comment_received",profile_username:"default",platform:"facebook",account_id:"103442252201452",comment:{id:c.id,text:c.text,from:c.user},post:{id:"103442252201452_123"}});
 assert.equal(polled._id,pushed._id);
 assert.equal(normalizeComment("default","1473054269235582_123",c),null);
 assert.equal(normalizeComment("default","103442252201452_123",{...c,user:{id:"103442252201452"}}),null);
});
test("branch and conversion permissions deny customers and unassigned staff",()=>{
 assert.deepEqual(branchesFor({role:"client",adminType:"super_admin"}),[]);
 assert.deepEqual(branchesFor({role:"admin",adminType:"sales",permissions:["social:del"]}),["DEL"]);
 assert(!canConvert({role:"admin",adminType:"sales",permissions:["social:del"]}));
 assert(canConvert({role:"admin",adminType:"sales",permissions:["social:del","quote:request"]}));
});
test("quote fields explicit, no fake email or injected ownership",()=>{
 const valid={email:"a@example.com",item:"Machinery",company:"Test Co",fromCountry:"CN",toCountry:"IN",fromLocationType:"Port",toLocationType:"Door",modeOfTransport:"Sea",modeOfShipment:"FCL",serviceScope:"CUSTOMS",shipmentType:"import",phoneCountryCode:"+91",status:"approved",assignedTo:"victim",socialBranch:"LDH"};
 const result=allowedQuoteFields(valid);
 assert.equal(result.email,"a@example.com");assert.equal(result.status,undefined);assert.equal(result.assignedTo,undefined);assert.equal(result.socialBranch,undefined);
 assert.throws(()=>allowedQuoteFields({...valid,email:""}));assert.throws(()=>allowedQuoteFields({...valid,shipmentType:"Not set"}));assert.throws(()=>allowedQuoteFields({...valid,gstin:"bad"}));
});
