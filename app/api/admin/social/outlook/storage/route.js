import {socialActor,socialDb} from "@/lib/social/access";
import {measureMailStorage,mailUsageHistory} from "@/lib/social/mail-storage";
export const dynamic="force-dynamic";
const respond=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
 try{
  const actor=await socialActor();if(!actor?.isSuper)return respond({error:"Super Admin access required"},403);
  const {connection}=await socialDb();
  const [report,history]=await Promise.all([measureMailStorage(connection.db),mailUsageHistory(connection.db)]);
  return respond({report,history});
 }catch{return respond({error:"Storage monitoring unavailable"},503);}
}
