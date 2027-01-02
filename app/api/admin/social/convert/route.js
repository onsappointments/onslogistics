import mongoose from "mongoose";
import SocialEnquiry from "@/models/SocialEnquiry";
import Quote from "@/models/Quote";
import CompanyGST from "@/models/CompanyGST";
import { getNextQuoteNumber } from "@/lib/getNextQuoteNumber";
import { socialActor, scope, sameOrigin } from "@/lib/social/access";
import {dmScope} from "@/lib/social/dm-leads.mjs";
import {findLead} from "@/lib/social/dm-lead-store";
import SocialReplyLock from "@/models/SocialReplyLock";
import {threadKey} from "@/lib/social/replies.mjs";
import { allowedQuoteFields } from "@/lib/social/core.mjs";
export async function POST(req) {
  try {
    if (!sameOrigin(req)) return Response.json({error:"Invalid origin"},{status:403});
    const actor = await socialActor();
    if (!actor?.canConvert) return Response.json({error:"Quotation permission required"},{status:403});
    const body = await req.json();
    let id = body.socialEnquiryId;
    if (typeof id !== "string" || !/^[0-9a-f]{24}$/.test(id)) return Response.json({error:"Invalid enquiry"},{status:400});
    const selected=await SocialEnquiry.findOne({_id:id,...scope(actor)}).lean();
    if(!selected)return Response.json({error:"Enquiry unavailable"},{status:404});
    if(dmScope(selected)){
      const lead=await findLead(selected,true);
      if(!lead||lead.conflict)return Response.json({error:"Conflicting legacy conversation. Super Admin review required."},{status:409});
      if(await SocialReplyLock.exists({_id:threadKey(selected)}))return Response.json({error:"Conversation has a pending or unconfirmed reply."},{status:409});
      id=lead.anchor._id;
    }
    let data;
    try { data = allowedQuoteFields(body); } catch(e) { return Response.json({error:e.message},{status:400}); }
    const owner = actor.user._id;
    const enquiry = await SocialEnquiry.findOneAndUpdate({ _id:id,...scope(actor),...(!actor.isSuper&&!actor.socialBranches.length?{platform:"outlook"}:{}),replyLock:{$in:[null,""]},status:{$in:["new","claimed","converting","converted"]},$or:[{ownerId:null},{ownerId:owner}] },{$set:{ownerId:owner,ownerName:actor.user.fullName,status:"converting"}},{new:true});
    if (!enquiry) return Response.json({error:"Enquiry unavailable or assigned to another employee"},{status:409});
    // Quote _id is deterministically the enquiry ID. Mongo's built-in unique _id
    // prevents races and makes retries safe even before secondary indexes exist.
    const quoteId = new mongoose.Types.ObjectId(id);
    let quote = await Quote.findById(quoteId);
    if (!quote) {
      if (data.gstin) {
        const company = await CompanyGST.findOne({gstin:data.gstin}).select("name").lean();
        if (company) data.company = company.name;
      }
      const quoteNo = await getNextQuoteNumber({mode:data.modeOfTransport, trade:data.shipmentType});
      try {
        quote = await Quote.create({...data,_id:quoteId,quoteNo,source:"INTERNAL",status:"pending",
          createdBy:owner,assignedTo:owner,assignedToName:actor.user.fullName,
          socialEnquiryId:id,socialBranch:enquiry.branch,socialPlatform:enquiry.platform,...(enquiry.platform==="outlook"?{socialMailbox:enquiry.accountId}:{}),howDidYouKnowUs:enquiry.platform === "outlook" ? "Email" : enquiry.platform === "facebook" ? "Facebook" : "Instagram"});
      } catch(e) {
        if(e?.code !== 11000) throw e;
        quote = await Quote.findById(quoteId);
      }
    }
    if (!quote || quote.socialEnquiryId !== id || String(quote.assignedTo) !== String(owner)) return Response.json({error:"Quotation conflict"},{status:409});
    await SocialEnquiry.updateOne({_id:id,ownerId:owner},{$set:{status:"converted",quoteId:quote._id,convertedAt:quote.createdAt}});
    return Response.json({success:true,quoteId:quote._id,quoteNo:quote.quoteNo});
  } catch { return Response.json({error:"Could not create quotation. Retry safely."},{status:503}); }
}
