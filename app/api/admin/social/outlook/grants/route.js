import {socialActor,sameOrigin} from "@/lib/social/access";
import {allowedMailboxes,mayGrant,digest} from "@/lib/social/outlook.mjs";
import OutlookMailboxGrant from "@/models/OutlookMailboxGrant";
import OutlookGrantAudit from "@/models/OutlookGrantAudit";
import User from "@/models/User";
const res=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 try{
  const actor=await socialActor(),boxes=allowedMailboxes(actor).filter(m=>m.manage);
  if(!boxes.length)return res({error:"Mailbox management access required"},403);
  const users=await User.find({role:"admin",adminType:{$nin:actor.isSuper?["super_admin"]:["super_admin","manager"]},_id:{$ne:actor.user._id}}).select("fullName email adminType").sort({fullName:1}).limit(500).lean();
  const grants=await OutlookMailboxGrant.find({userId:{$in:users.map(u=>u._id)},address:{$in:boxes.map(m=>m.address)}}).select("userId address read send manage").lean();
  return res({users,grants,mailboxes:boxes,isSuper:actor.isSuper});
 }catch{return res({error:"Unable to load mailbox access"},503);}
}
export async function PUT(req){
 try{
  if(!sameOrigin(req))return res({error:"Invalid origin"},403);
  const actor=await socialActor();if(!actor)return res({error:"Access denied"},403);
  const body=await req.json();if(typeof body?.userId!=="string"||!/^[a-f0-9]{24}$/i.test(body.userId))return res({error:"Invalid employee"},400);
  const mailbox=allowedMailboxes(actor).find(m=>m.address===body.address&&m.manage);
  const user=await User.findById(body.userId).select("role adminType").lean();
  const rights={read:body.read,send:body.send,manage:body.manage};
  if(!mayGrant(actor,mailbox,user,rights))return res({error:"Not authorized to assign these permissions"},403);
  const key=digest([String(user._id),mailbox.address]);
  // Persist a per-mailbox unique grant; no overwriting unrelated mailbox grants.
  await OutlookMailboxGrant.updateOne({_id:key},{$set:{userId:user._id,address:mailbox.address,...rights,updatedBy:actor.user._id}},{upsert:true});
  await OutlookGrantAudit.create({actorId:actor.user._id,targetId:user._id,address:mailbox.address,...rights});
  return res({success:true});
 }catch{return res({error:"Unable to update mailbox access"},503);}
}
