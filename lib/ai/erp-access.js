import {getServerSession} from "next-auth";
import {authOptions} from "@/lib/authOptions";
import {socialDb} from "@/lib/social/access";
import User from "@/models/User";
import OutlookMailboxGrant from "@/models/OutlookMailboxGrant";
import {allowedMailboxes} from "@/lib/social/outlook.mjs";
import {branchesFor} from "@/lib/social/core.mjs";
import {AiError} from "@/lib/ai/gemini.mjs";
import {validId} from "@/lib/ai/config.mjs";
import Job from "@/models/Job";
import Quote from "@/models/Quote";
import TechnicalQuote from "@/models/TechnicalQuote";
import {jobVisibility,quoteVisibility,canSeeTechnical} from "./erp-work.mjs";
const LIMIT=150;
export async function erpActor(){
 const session=await getServerSession(authOptions);
 if(!validId(session?.user?.id))throw new AiError("Admin access required.",403);
 const mongo=await socialDb(),user=await User.findById(session.user.id).select("role adminType permissions").lean();
 if(user?.role!=="admin")throw new AiError("Admin access required.",403);
 const mailGrants=user.adminType==="super_admin"?[]:await OutlookMailboxGrant.find({userId:user._id,read:true}).lean();
 const a={user,mailGrants,socialBranches:branchesFor(user)};
 return {a,boxes:allowedMailboxes(a),demo:false,db:mongo.connection.db};
}
export async function loadErp(ctx){
 const {a,boxes}=ctx,user=a.user,scope=quoteVisibility(user,boxes,a.socialBranches);
 // The quote collection is filtered before joining any technical data. Only assigned
 // owners (or super admins) can see finalized/technical information.
 const techFilter=user.adminType==="super_admin"?{}:{assignedTo:user._id};
 const [jobs,quotes]=await Promise.all([
  Job.find({...jobVisibility(user),status:{$in:["new","active"]}}).select("_id jobId jobNumber company status shipmentType stage currentStage assignedTo createdBy createdAt updatedAt documents._id documents.name documents.confirmed documents.isCompleted documents.uploadedAt documents.confirmedAt documents.fileUrl documents.uploadedFile containerNumber containers.containerNumber containers.events.status containers.events.eventType containers.events.cycleStep containers.events.eta containers.events.createdAt containers.events.updatedAt containers.events.eventDate containers.events.actualDeparture").sort({updatedAt:-1,_id:-1}).limit(LIMIT+1).maxTimeMS(8000).lean(),
  Quote.aggregate([
   {$match:scope},
   {$project:{_id:1,quoteNo:1,company:1,source:1,status:1,assignedTo:1,shipmentType:1,createdAt:1,updatedAt:1}},
   {$lookup:{from:TechnicalQuote.collection.name,localField:"_id",foreignField:"clientQuoteId",pipeline:[{$project:{_id:1,status:1,shipmentType:1,createdAt:1,updatedAt:1,quoteValidity:1,grandTotalINR:1}}],as:"technical"}},
   {$unwind:{path:"$technical",preserveNullAndEmptyArrays:true}},
   {$match:{$or:[
    {status:{$in:["pending","reviewing","indicative_sent","approved"]},"technical._id":{$exists:false}},
    {...techFilter,status:{$nin:["closed","rejected"]},"technical.status":{$in:["draft","internal_review","sent_to_client","client_rejected"]}},
    {...techFilter,"technical.status":"client_approved"}
   ]}},
   {$addFields:{recency:{$max:["$updatedAt","$technical.updatedAt"]}}},
   {$sort:{recency:-1,_id:-1}},{$limit:LIMIT+1}
  ]).option({maxTimeMS:8000})
 ]);
 const parents=quotes.slice(0,LIMIT).map(q=>q._id);
 // Check existence across all jobs to prevent duplicate conversion. No linked job
 // metadata from outside job permissions is returned to the UI.
 const linked=parents.length?await Job.distinct("quoteId",{quoteId:{$in:parents}}).maxTimeMS(5000):[];
 return {jobs:jobs.slice(0,LIMIT),quotes:quotes.slice(0,LIMIT),linkedQuoteIds:new Set(linked.map(String)),partial:jobs.length>LIMIT||quotes.length>LIMIT};
}
export async function revalidateErpTask(ctx,t){
 const {a,boxes}=ctx,user=a.user;
 if(t.source==="job")return Boolean(await Job.exists({_id:t.sourceId,...jobVisibility(user),status:{$in:["new","active"]}}));
 const scope=quoteVisibility(user,boxes,a.socialBranches);
 if(t.source==="quote"){
  const q=await Quote.findOne({_id:t.sourceId,...scope}).select("_id assignedTo status").lean();
  return Boolean(q&&!["closed","rejected"].includes(q.status));
 }
 if(t.source==="finalized"){
  const tech=await TechnicalQuote.findById(t.sourceId).select("clientQuoteId status").lean();
  if(!tech||!["sent_to_client","client_approved"].includes(tech.status))return false;
  const parent=await Quote.findOne({_id:tech.clientQuoteId,...scope}).select("_id assignedTo").lean();
  return Boolean(parent&&canSeeTechnical(parent,user));
 }
 return false;
}
