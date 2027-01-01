import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";
// Existing admin-management permission remains valid, but delegated creators
// cannot grant super-admin access, branch scopes or permissions they lack.
export async function adminManager() {
  const session=await getServerSession(authOptions);
  if(!session?.user?.id)return null;
  await connectDB();
  const actor=await User.findById(session.user.id).select("role adminType permissions").lean();
  if(actor?.role!=="admin" || (actor.adminType!=="super_admin" && !actor.permissions?.includes("admin:create")))return null;
  return actor;
}
export function mayManage(actor, target, adminType, permissions) {
  if(!actor || !Array.isArray(permissions) || !permissions.every(x=>typeof x==="string"))return false;
  if(actor.adminType==="super_admin")return true;
  if(target?.adminType==="super_admin" || adminType==="super_admin")return false;
  if(permissions.some(p=>p.startsWith("social:")||!actor.permissions.includes(p)))return false;
  if(target?.permissions?.some(p=>p.startsWith("social:")||!actor.permissions.includes(p)))return false;
  return true;
}
