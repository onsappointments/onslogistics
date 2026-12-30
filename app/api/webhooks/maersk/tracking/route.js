import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import MaerskWebhookEvent from "@/models/MaerskWebhookEvent";
import { validateMaerskCloudEvent, verifyMaerskWebhookSignature } from "@/lib/maersk/webhooks";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Public Maersk-to-ONS webhook receiver.
 * Signature verification uses the exact raw body; Mongo's unique
 * (product, source, eventId) index makes Maersk retries idempotent.
 */
export async function POST(request) {
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > 1024 * 1024) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  const secret = process.env.MAERSK_TRACKING_WEBHOOK_SECRET || process.env.MAERSK_WEBHOOK_SECRET;
  const signHeader = request.headers.get("Sign");
  if (!verifyMaerskWebhookSignature(rawBody, signHeader, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let event;
  try { event = JSON.parse(rawBody); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }

  const validationError = validateMaerskCloudEvent(event);
  if (validationError) return NextResponse.json({ error: validationError }, { status: 400 });

  try {
    await connectDB();
    await MaerskWebhookEvent.create({
      product: "ocean-track-and-trace",
      eventId: event.id,
      source: event.source,
      eventType: event.type,
      eventTime: new Date(event.time),
      subscriptionReference: event.subscriptionReference,
      payload: event,
      processingStatus: "received",
    });
    // The DCSA webhook contracts specify 204 for successful receipt.
    return new Response(null, { status: 204 });
  } catch (error) {
    // Maersk retries can deliver the same CloudEvent more than once.
    if (error?.code === 11000) return new Response(null, { status: 204 });
    console.error("[Maersk ocean-track-and-trace webhook]", error);
    return NextResponse.json({ error: "Webhook could not be persisted" }, { status: 500 });
  }
}
