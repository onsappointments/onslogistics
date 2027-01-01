import { normalizeWebhook, verifySignature } from "@/lib/social/core.mjs";
import { socialDb } from "@/lib/social/access";
import { storeEnquiry } from "@/lib/social/store";
export const runtime = "nodejs";
export async function POST(req) {
  if (process.env.SOCIAL_CRM_INGEST_ENABLED !== "true" || process.env.SOCIAL_CRM_ENABLED !== "true") return Response.json({ error: "Disabled" }, { status: 503 });
  const size = 256 * 1024;
  if (Number(req.headers.get("content-length")) > size) return Response.json({}, { status: 413 });
  const body = Buffer.from(await req.arrayBuffer());
  if (body.length > size) return Response.json({}, { status: 413 });
  if (!verifySignature(body, req.headers.get("x-upload-post-timestamp"), req.headers.get("x-upload-post-signature"), process.env.UPLOAD_POST_WEBHOOK_SECRET)) return Response.json({}, { status: 401 });
  let event;
  try { event = JSON.parse(body.toString("utf8")); } catch { return Response.json({}, { status: 400 }); }
  if (req.headers.get("x-upload-post-event") !== event?.event) return Response.json({}, { status: 400 });
  const normalized = normalizeWebhook(event);
  if (!normalized) return Response.json({ ignored: true });
  try {
    await socialDb();
    await storeEnquiry({ ...normalized, createdAt: new Date(), updatedAt: new Date() });
    return Response.json({ accepted: true });
  } catch { return Response.json({ error: "Temporarily unavailable" }, { status: 503 }); }
}
