import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import { allowedMailboxes } from "./outlook.mjs";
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
  const branches = branchesFor(user);
  if (!branches.length) return null;
  return { user, branches, canConvert: canConvert(user), isSuper: user.adminType === "super_admin" };
}
export function scope(actor) {
  return { branch: { $in: actor.branches }, $and:[{$or:[{platform:{$ne:"outlook"}},...allowedMailboxes(actor).map(m=>({platform:"outlook",branch:m.branch,profile:m.profile,accountId:m.address}))]}] };
}
export function sameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(req.url).origin; } catch { return false; }
}
