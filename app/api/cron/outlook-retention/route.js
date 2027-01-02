import {timingSafeEqual} from "node:crypto";
import {socialDb} from "@/lib/social/access";
import {compactOldMail,measureMailStorage,recordMailUsage} from "@/lib/social/mail-storage";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req){
 const secret=process.env.CRON_SECRET,actual=Buffer.from(req.headers.get("authorization")||""),expected=Buffer.from("Bearer "+(secret||""));
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return Response.json({error:"Unauthorized"},{status:401});
 if(process.env.VERCEL_ENV!=="production"||process.env.OUTLOOK_CRM_ENABLED!=="true")return Response.json({skipped:true});
 try{
  const {connection}=await socialDb();
  const retention=await compactOldMail().catch(()=>({error:"Compaction unavailable",compacted:null}));
  const report=await measureMailStorage(connection.db);
  await recordMailUsage(connection.db,report,retention);
  return Response.json({success:!retention.error,retention,usage:report.database},{status:retention.error?503:200});
 }catch{return Response.json({error:"Outlook maintenance unavailable"},{status:503});}
}
