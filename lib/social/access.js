import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import OutlookMailboxGrant from "@/models/OutlookMailboxGrant";
import { allowedMailboxes } from "./outlook.mjs";
import { canCreateQuote } from "../quotePermissions.mjs";
import { branchesFor, canConvert } from "./core.mjs";
export async function socialDb() {
  if (process.env.SOCIAL_CRM_ENABLED !== "true" || !process.env.SOCIAL_CRM_DB_NAME) throw new Error("Social CRM is disabled");
  const db = await connectDB();
  const name = db.connection.name;
  if (name !== process.env.SOCIAL_CRM_DB_NAME || (process.env.VERCEL_ENV !== "production" && !/test|preview/i.test(name))) throw new Error("Social CRM database not approved");
  return db;
}
export async function socialActor() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;
  await socialDb();
  const user = await User.findById(session.user.id).select("role adminType permissions fullName").lean();
  if(user?.role!=="admin")return null;
  const socialBranches=branchesFor(user);
  const mailGrants=user.adminType==="super_admin"?[]:await OutlookMailboxGrant.find({userId:user._id,read:true}).lean();
  const actor={user,socialBranches,mailGrants,isSuper:user.adminType==="super_admin"};
  const mailboxes=allowedMailboxes(actor);
  const branches=[...new Set([...socialBranches,...mailboxes.map(m=>m.branch)])];
  // Operations and other admins may have mail access without social-media permissions.
  if(!branches.length)return null;
  return {...actor,branches,canConvert:canConvert(user)||(mailboxes.length>0&&canCreateQuote(user))};
}
export function scope(actor) {
  return {$and:[{$or:[{platform:{$in:["facebook","instagram"]},branch:{$in:actor.socialBranches}},...allowedMailboxes(actor).map(m=>({platform:"outlook",branch:m.branch,profile:m.profile,accountId:m.address}))]}]};
}
export function sameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(req.url).origin; } catch { return false; }
}

