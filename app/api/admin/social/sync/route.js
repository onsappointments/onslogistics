import { socialActor, sameOrigin } from "@/lib/social/access";
import { syncFacebookComments } from "@/lib/social/sync";
export const maxDuration = 300;
export async function POST(req) {
  try {
    if (!sameOrigin(req)) return Response.json({error:"Invalid origin"},{status:403});
    const actor=await socialActor();
    if (!actor?.isSuper) return Response.json({error:"Super admin required"},{status:403});
    if(process.env.SOCIAL_CRM_INGEST_ENABLED!=="true") return Response.json({error:"Ingestion disabled"},{status:503});
    return Response.json({results:await syncFacebookComments()});
  } catch { return Response.json({error:"Sync unavailable"},{status:503}); }
}
