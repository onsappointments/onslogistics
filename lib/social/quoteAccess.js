import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import User from "@/models/User";
import { branchesFor } from "./core.mjs";
// This guard is invoked after the existing DB connection.
export async function canViewSocialQuote(quote) {
  if(!quote?.socialEnquiryId) return true;
  const session=await getServerSession(authOptions);
  if(!session?.user?.id)return false;
  const actor=await User.findById(session.user.id).select("role adminType permissions").lean();
  return branchesFor(actor).includes(quote.socialBranch) && (actor.adminType==="super_admin" || String(quote.assignedTo)===String(actor._id));
}
