import { canCreateQuote } from "@/lib/quotePermissions.mjs";
import SocialEnquiry from "@/models/SocialEnquiry";
import {allowedMailboxes} from "@/lib/social/outlook.mjs";
import Quote from "@/models/Quote";
import User from "@/models/User";
import SocialDmLead from "@/models/SocialDmLead";
import {branchesFor} from "@/lib/social/core.mjs";
import {dmScope,leadPipeline,displayLead,queueFilter} from "@/lib/social/dm-leads.mjs";
import {findLead} from "@/lib/social/dm-lead-store";
import SocialReplyLock from "@/models/SocialReplyLock";
import {threadKey} from "@/lib/social/replies.mjs";
import { socialActor, scope, sameOrigin } from "@/lib/social/access";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (body, status=200) => Response.json(body, { status, headers });
export async function GET(req) {
  try {
    const actor = await socialActor();
    if (!actor) return reply({ error: "Access denied" },403);
    const p = new URL(req.url).searchParams;
    const q = scope(actor);
    const canAssign=actor.isSuper||actor.user.adminType==="manager";
    if(p.get("assignees")==="true"){
      const branch=p.get("branch");
      if(!canAssign||!actor.socialBranches.includes(branch))return reply({error:"Assignment access denied"},403);
      const users=await User.find({role:"admin",adminType:{$in:["super_admin","manager","sales"]}}).select("fullName role adminType permissions").sort({fullName:1}).limit(500).lean();
      return reply({users:users.filter(u=>branchesFor(u).includes(branch)).map(u=>({id:String(u._id),name:u.fullName}))});
    }
    const branch = p.get("branch");
    if (branch && !actor.branches.includes(branch)) return reply({error:"Branch access denied"},403);
    if (branch) q.branch = branch;
    const platform = p.get("platform");
    if (["instagram","facebook","outlook"].includes(platform)) q.platform = platform;
    else q.platform={$in:["instagram","facebook"]};
    if(platform!=="outlook"&&!actor.socialBranches.length)return reply({error:"Social enquiry access denied"},403);
    const mailbox=p.get("mailbox");
    if(mailbox){if(platform!=="outlook"||!allowedMailboxes(actor).some(m=>m.address===mailbox))return reply({error:"Mailbox access denied"},403);q.accountId=mailbox;}
    const id=p.get("id");
    if(id){if(!/^[0-9a-f]{24}$/.test(id))return reply({error:"Invalid enquiry"},400);q._id=id;}
    const status = p.get("status");
    const validStatus=["new","claimed","converting","converted","dismissed"].includes(status);
    const page = Math.max(1, Math.min(1000, Number.parseInt(p.get("page") || "1",10) || 1));
    let rows,count;
    if(platform==="outlook"){
      if(validStatus)q.status=status;
      [rows,count]=await Promise.all([SocialEnquiry.find(q).sort({occurredAt:-1,_id:-1}).skip((page-1)*30).limit(30).lean(),SocialEnquiry.countDocuments(q)]);
    }else{
      // Group before status/assignment filtering and pagination. New DMs do not create a separate lead.
      const after={...queueFilter(p.get("queue")||"all",actor.user._id),...(validStatus?{"anchor.status":status}:{})};
      // Direct lookup of a legacy message resolves its whole conversation, not just that one message.
      if(id){
        const selected=await SocialEnquiry.findOne(q).lean();
        if(!selected)return reply({rows:[],count:0,page,branches:actor.socialBranches,actorId:String(actor.user._id),canConvert:false,canAssign},200);
        if(dmScope(selected)){delete q._id;Object.assign(q,dmScope(selected));}
      }
      const [result]=await SocialEnquiry.aggregate([...leadPipeline(q,SocialDmLead.collection.name,SocialEnquiry.collection.name),{$match:after},{$facet:{rows:[{$sort:{"latest.occurredAt":-1,"anchor._id":-1}},{$skip:(page-1)*30},{$limit:30}],count:[{$count:"n"}]}}]).allowDiskUse(true).option({maxTimeMS:15000});
      rows=(result?.rows||[]).map(displayLead);count=result?.count?.[0]?.n||0;
    }
    // Repair display if process stopped after Quote creation but before enquiry update.
    const quotes = await Quote.find({ _id: { $in: rows.map(r=>r._id) }, socialEnquiryId: { $exists: true } }).select("_id socialEnquiryId quoteNo assignedTo").lean();
    const byId = new Map(quotes.map(q=>[q.socialEnquiryId,q]));
    return reply({ rows: rows.map(r=> {
      const quote = byId.get(r._id);
      return { ...r, status: quote ? "converted" : r.status, quoteId: quote?._id || r.quoteId,
        quoteNo: quote?.quoteNo, canOpenQuote: !!quote && (actor.isSuper || String(quote.assignedTo) === String(actor.user._id)) };
    }), count, page, branches: platform==="outlook"?actor.branches:actor.socialBranches, actorId: String(actor.user._id), canConvert: platform==="outlook"?actor.canConvert:(actor.socialBranches.length>0&&canCreateQuote(actor.user)), canSync: actor.isSuper, canAssign, dmSyncPreview: process.env.VERCEL_ENV !== "production" });
  } catch { return reply({ error: "CRM unavailable or not enabled" },503); }
}
export async function PATCH(req) {
  try {
    if (!sameOrigin(req)) return reply({error:"Invalid origin"},403);
    const actor = await socialActor();
    if (!actor) return reply({ error: "Access denied" },403);
    let { id, action, targetId } = await req.json();
    if (!/^[0-9a-f]{24}$/.test(id || "") || !["claim","dismiss","reopen","assign"].includes(action)) return reply({error:"Invalid action"},400);
    let selected=await SocialEnquiry.findOne({_id:id,...scope(actor)}).lean();
    if(!selected)return reply({error:"Enquiry unavailable"},404);
    const dm=dmScope(selected);
    if(dm){
      const lead=await findLead(selected,true);
      if(!lead||lead.conflict)return reply({error:"Legacy conversation has conflicting assignments or quotations. Super Admin review required."},409);
      if(await SocialReplyLock.exists({_id:threadKey(selected)}))return reply({error:"Conversation has a pending or unconfirmed reply."},409);
      id=lead.anchor._id;selected=lead.anchor;
    }
    const owner = actor.user._id;
    const base = { _id:id, ...scope(actor), replyLock:{$in:[null,""]}, quoteId:null };
    let filter,set;
    if(action==="assign"){
      if(!dm||!(actor.isSuper||actor.user.adminType==="manager")||typeof targetId!=="string"||!/^[a-f0-9]{24}$/.test(targetId))return reply({error:"Assignment access denied"},403);
      const target=await User.findById(targetId).select("role adminType permissions fullName").lean();
      if(!branchesFor(target).includes(selected.branch))return reply({error:"Employee has no permission for this branch"},403);
      filter={...base,status:"new",ownerId:null};set={status:"claimed",ownerId:target._id,ownerName:target.fullName};
    }
    else if (action === "claim") { filter = {...base, status:"new",ownerId:null}; set = {status:"claimed", ownerId:owner,ownerName:actor.user.fullName}; }
    else if (action === "dismiss") { filter = {...base,status:{$in:["new","claimed"]}, $or:[{ownerId:null},{ownerId:owner}]}; set = {status:"dismissed"}; }
    else { filter = {...base,status:"dismissed", $or:[{ownerId:null},{ownerId:owner}]}; set = dm?{status:selected.ownerId?"claimed":"new"}:{status:"new",ownerId:null,ownerName:null}; }
    // A converted quote may exist even if the enquiry update was interrupted.
    if (await Quote.exists({socialEnquiryId:id})) return reply({error:"Already converted"},409);
    const row = await SocialEnquiry.findOneAndUpdate(filter,{$set:set},{new:true});
    return row ? reply({success:true}) : reply({error:"Enquiry unavailable or assigned to another employee"},409);
  } catch { return reply({error:"Unable to update enquiry"},503); }
}

