import { timingSafeEqual } from "node:crypto";
import { socialDb } from "@/lib/social/access";
import { syncFacebookComments } from "@/lib/social/sync";
export const maxDuration = 300;
export async function POST(req) {
  const secret=process.env.SOCIAL_CRM_SYNC_SECRET;
  const actual=Buffer.from(req.headers.get("authorization")||"");
  const expected=Buffer.from("Bearer "+(secret||""));
  if(!secret || actual.length!==expected.length || !timingSafeEqual(actual,expected)) return Response.json({error:"Unauthorized"},{status:401});
  if(process.env.SOCIAL_CRM_INGEST_ENABLED!=="true") return Response.json({error:"Ingestion disabled"},{status:503});
  try { await socialDb(); return Response.json({results:await syncFacebookComments()}); }
  catch { return Response.json({error:"Sync unavailable"},{status:503}); }
}
