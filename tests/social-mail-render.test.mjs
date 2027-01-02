import test from "node:test";
import assert from "node:assert/strict";
import {sanitizeMailHtml,plainMailHtml,collectInlineCids,MAX_HTML} from "../lib/social/mail-render.mjs";
import {safeMailLink,linkText} from "../lib/mailLinkText.mjs";
import {fetchMailBody,fetchInlineMailImages} from "../lib/social/outlook.mjs";
const row={accountId:"info@onslog.com",externalId:"opaque+/="};
test("email formatting preserves tables, inline CSS, safe stylesheet and links",()=>{
 const html='<html><head><style>.banner{background:#123456;color:white}@media (max-width:600px){.banner{width:100%}}</style></head><body><table width="100%" style="border-collapse:collapse"><tr><td class="banner"><strong>Quote</strong> <a href="https://example.com/?x=1&amp;y=2">See offer</a></td></tr></table><p>https://example.org/path.</p></body></html>';
 const r=sanitizeMailHtml(html);
 assert.match(r.html,/<style>\.banner\{background:#123456;color:white\}/);assert(r.html.includes("@media (max-width:600px)"));
 assert(r.html.includes('<table style="border-collapse:collapse" width="100%">'));assert(r.html.includes("<strong>Quote</strong>"));
 assert(r.html.includes('href="https://example.com/?x=1&amp;y=2"'));assert(r.html.includes('target="_blank" rel="noopener noreferrer"'));assert(r.html.includes('href="https://example.org/path"'));
});
test("active content and resource URLs removed; external images blocked",()=>{
 const input='<script>alert(1)</script><meta http-equiv="refresh" content="0;url=https://evil.invalid"><base href="https://evil.invalid"><form><input><button>Submit</button></form><iframe src="https://evil.invalid"></iframe><svg onload="alert(2)"></svg><div onclick="alert(1)" style="color:blue;background:url(https://evil.invalid/x);position:fixed">text</div><style>@import "https://evil.invalid/tracker"; .x{background-image:url(https://evil.invalid);color:green} @font-face{font-family:X;src:url(https://evil.invalid)}</style><img src="https://evil.invalid/pixel" onerror="alert(3)" alt="Logo"><a href="java&#x73;cript:alert(1)">Unsafe</a><a href="data:text/html,evil">Unsafe</a><a href="/admin">Unsafe</a>';
 const r=sanitizeMailHtml(input);
 for(const re of [/<script/i,/<iframe/i,/<form/i,/<svg/i,/<meta/i,/onclick=/i,/onerror=/i,/javascript:/i,/data:text/i,/evil\.invalid/i,/position:fixed/i,/href="\/admin"/i])assert(!re.test(r.html),re.source+" in "+r.html);
 assert(r.html.includes("color:blue"));assert(r.html.includes(".x{color:green}"));assert(r.html.includes("[Image not loaded: Logo]"));assert.equal(r.blockedImages,1);
});
test("inline CID and data images limited to raster; no link nesting or unescaped text",()=>{
 const html='<img src="cid:logo%40ons"><img src="data:image/svg+xml;base64,AAAA"><img src="data:image/png;base64,AAAA"><a href="https://example.com">https://example.org</a><p>&lt;script&gt;</p>';
 assert.deepEqual(collectInlineCids(html),["logo@ons"]);
 const r=sanitizeMailHtml(html,{"logo@ons":"data:image/png;base64,AAAA"});
 assert.equal(r.blockedImages,1);assert.equal((r.html.match(/<img/g)||[]).length,2);assert(!r.html.includes("image/svg"));assert.equal((r.html.match(/<a /g)||[]).length,1);assert(r.html.includes("&lt;script&gt;"));
 assert(sanitizeMailHtml("a".repeat(MAX_HTML+1)).limited);
});
test("plaintext links are safe and punctuation preserved",()=>{
 assert.equal(safeMailLink("javascript:alert(1)"),null);assert.equal(safeMailLink("https://user:pass@example.com"),null);assert.equal(safeMailLink("https://example.com"),"https://example.com/");
 assert.deepEqual(linkText("See https://example.org/a.  Then https://example.com!").map(x=>x.text),["See ","https://example.org/a",".  Then ","https://example.com","!"]);
 assert.match(plainMailHtml("<hello> https://example.org/a"),/&lt;hello&gt; <a href="https:\/\/example.org\/a"/);
});
test("Graph rich body preserves immutable ID and requests sanitized HTML, no unsafe flag",async()=>{
 const result=await fetchMailBody(row,"fixture",async(url,o)=>{assert(url.includes("/users/info%40onslog.com/messages/opaque%2B%2F%3D"));assert(o.headers.Prefer.includes('outlook.body-content-type="html"'));assert(!o.headers.Prefer.includes("allow-unsafe"));return Response.json({id:row.externalId,body:{contentType:"html",content:"<b>Hi</b>"}});});
 assert.equal(result.content,"<b>Hi</b>");
 await assert.rejects(()=>fetchMailBody(row,"fixture",async()=>Response.json({id:"other",body:{contentType:"html",content:"wrong"}})));
});
test("inline images use only matching file IDs in the authorized mailbox; no external requests",async()=>{
 const calls=[];const images=await fetchInlineMailImages(row,"fixture",["logo"],async(url,o)=>{
 calls.push(url);assert(url.startsWith("https://graph.microsoft.com/v1.0/users/info%40onslog.com/messages/opaque%2B%2F%3D/attachments"));
 if(calls.length===1)return Response.json({value:[{"@odata.type":"#microsoft.graph.fileAttachment",id:"image",contentId:"logo",isInline:true,contentType:"image/png",size:4},{"@odata.type":"#microsoft.graph.fileAttachment",id:"other",contentId:"no",isInline:true,contentType:"image/png",size:4},{"@odata.type":"#microsoft.graph.referenceAttachment",id:"reference",contentId:"logo",isInline:true,contentType:"image/png",size:4}]});
 assert(url.endsWith("/image/$value"));return new Response(Buffer.from([1,2,3,4]));
 });
 assert.equal(images.logo,"data:image/png;base64,AQIDBA==");assert.equal(calls.length,2);
});
