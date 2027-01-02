import SocialEnquiry from "@/models/SocialEnquiry";
import {allowedMailboxes,outlookOutbound,outlookMock} from "@/lib/social/outlook.mjs";
import Quote from "@/models/Quote";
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
    const branch = p.get("branch");
    if (branch && !actor.branches.includes(branch)) return reply({error:"Branch access denied"},403);
    if (branch) q.branch = branch;
    const platform = p.get("platform");
    if (["instagram","facebook","outlook"].includes(platform)) q.platform = platform;
    const status = p.get("status");
    if (["new","claimed","converting","converted","dismissed"].includes(status)) q.status = status;
    const page = Math.max(1, Math.min(1000, Number.parseInt(p.get("page") || "1",10) || 1));
    const [rows, count] = await Promise.all([
      SocialEnquiry.find(q).sort({ occurredAt:-1, _id:-1 }).skip((page-1)*30).limit(30).lean(),
      SocialEnquiry.countDocuments(q),
    ]);
    // Repair display if process stopped after Quote creation but before enquiry update.
    const quotes = await Quote.find({ _id: { $in: rows.map(r=>r._id) }, socialEnquiryId: { $exists: true } }).select("_id socialEnquiryId quoteNo assignedTo").lean();
    const byId = new Map(quotes.map(q=>[q.socialEnquiryId,q]));
    return reply({ rows: rows.map(r=> {
      const quote = byId.get(r._id);
      return { ...r, status: quote ? "converted" : r.status, quoteId: quote?._id || r.quoteId,
        quoteNo: quote?.quoteNo, canOpenQuote: !!quote && (actor.isSuper || String(quote.assignedTo) === String(actor.user._id)) };
    }), count, page, branches: actor.branches, actorId: String(actor.user._id), canConvert: actor.canConvert, canSync: actor.isSuper, dmSyncPreview: process.env.VERCEL_ENV !== "production", outlookMailboxes:allowedMailboxes(actor).map(m=>({branch:m.branch,address:m.address})), outlookCanSend:outlookOutbound()||outlookMock(), outlookMock:outlookMock() });
  } catch { return reply({ error: "CRM unavailable or not enabled" },503); }
}
export async function PATCH(req) {
  try {
    if (!sameOrigin(req)) return reply({error:"Invalid origin"},403);
    const actor = await socialActor();
    if (!actor) return reply({ error: "Access denied" },403);
    const { id, action } = await req.json();
    if (!/^[0-9a-f]{24}$/.test(id || "") || !["claim","dismiss","reopen"].includes(action)) return reply({error:"Invalid action"},400);
    const owner = actor.user._id;
    const base = { _id:id, ...scope(actor), replyLock:{$in:[null,""]}, quoteId:null };
    let filter,set;
    if (action === "claim") { filter = {...base, status:"new",ownerId:null}; set = {status:"claimed", ownerId:owner,ownerName:actor.user.fullName}; }
    else if (action === "dismiss") { filter = {...base,status:{$in:["new","claimed"]}, $or:[{ownerId:null},{ownerId:owner}]}; set = {status:"dismissed"}; }
    else { filter = {...base,status:"dismissed", $or:[{ownerId:null},{ownerId:owner}]}; set = {status:"new",ownerId:null,ownerName:null}; }
    // A converted quote may exist even if the enquiry update was interrupted.
    if (await Quote.exists({socialEnquiryId:id})) return reply({error:"Already converted"},409);
    const row = await SocialEnquiry.findOneAndUpdate(filter,{$set:set},{new:true});
    return row ? reply({success:true}) : reply({error:"Enquiry unavailable or assigned to another employee"},409);
  } catch { return reply({error:"Unable to update enquiry"},503); }
}
