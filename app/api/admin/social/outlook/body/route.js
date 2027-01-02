import {socialActor,scope} from "@/lib/social/access";
import {emailThread,outlookMock,graphToken,fetchMailBody,fetchInlineMailImages} from "@/lib/social/outlook.mjs";
import {sanitizeMailHtml,collectInlineCids,plainMailHtml,MAX_HTML} from "@/lib/social/mail-render.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
export const dynamic="force-dynamic";
export const maxDuration=60;
const respond=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const demo='<div style="font-family:Arial"><style>.banner{background-color:#123d75;color:white;padding:16px}.lines td{border:1px solid #cbd5e1;padding:8px}</style><h2 class="banner">Freight enquiry</h2><p>Dear ONS team,</p><p>Please review the <strong>shipment details</strong> below.</p><table class="lines" width="100%"><tr><td>Origin</td><td>Shanghai</td></tr><tr><td>Destination</td><td>Ludhiana</td></tr><tr><td>Equipment</td><td>1 × 40 ft</td></tr></table><p><a href="https://example.com/">Example shipment link</a></p><p>Regards,<br>Demo customer</p></div>';
export async function GET(req){
 try{
  const actor=await socialActor();if(!actor)return respond({error:"Access denied"},403);
  const id=new URL(req.url).searchParams.get("id");if(!/^[a-f0-9]{24}$/.test(id||""))return respond({error:"Invalid email"},400);
  const row=await SocialEnquiry.findOne({_id:id,platform:"outlook",...scope(actor)}).lean();
  if(!row||!emailThread(row))return respond({error:"Email unavailable"},404);
  if(outlookMock())return respond({...sanitizeMailHtml(demo),format:"html",mock:true});
  const token=await graphToken();
  let body;try{body=await fetchMailBody(row,token);}catch{return respond({error:"Original message unavailable. Use the saved text or Outlook."},502);}
  if(body.type!=="html")return respond({html:plainMailHtml(body.content),format:"text",limited:body.content.length>MAX_HTML,blockedImages:0});
  if(body.content.length>MAX_HTML)return respond({html:plainMailHtml(row.content),format:"text",limited:true,blockedImages:0});
  let images={};try{images=await fetchInlineMailImages(row,token,collectInlineCids(body.content));}catch{}
  const formatted=sanitizeMailHtml(body.content,images);
  if(!formatted.html)return respond({html:plainMailHtml(row.content),format:"text",limited:true,blockedImages:formatted.blockedImages});
  return respond({...formatted,format:"html"});
 }catch{return respond({error:"Email formatting unavailable"},503);}
}
