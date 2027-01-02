import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import User from "@/models/User";
import OutlookMailboxGrant from "@/models/OutlookMailboxGrant";
import { allowedMailboxes } from "./outlook.mjs";
import { branchesFor } from "./core.mjs";
// This guard is invoked after the existing DB connection.
export async function canViewSocialQuote(quote) {
  if(!quote?.socialEnquiryId) return true;
  const session=await getServerSession(authOptions);
  if(!session?.user?.id)return false;
  const actor=await User.findById(session.user.id).select("role adminType permissions").lean();
  if(actor?.role!=="admin")return false;
  const owns=actor.adminType==="super_admin"||String(quote.assignedTo)===String(actor._id);
  if(!owns)return false;
  if(quote.socialPlatform==="outlook"){
    const mailGrants=actor.adminType==="super_admin"?[]:await OutlookMailboxGrant.find({userId:actor._id,read:true}).lean();
    return allowedMailboxes({user:actor,mailGrants}).some(m=>m.address===quote.socialMailbox&&m.branch===quote.socialBranch);
  }
  return branchesFor(actor).includes(quote.socialBranch);
}
