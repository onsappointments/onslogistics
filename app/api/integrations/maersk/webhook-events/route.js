import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import connectDB from "@/lib/mongodb";
import MaerskWebhookEvent from "@/models/MaerskWebhookEvent";

export const dynamic = "force-dynamic";

/** Admin-only read API for the standalone Maersk webhook inbox. */
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const limit = Math.min(Math.max(Number(params.get("limit")) || 50, 1), 100);
  const filter = {};
  const product = params.get("product");
  const status = params.get("status");
  if (["booking-status", "ocean-track-and-trace"].includes(product)) filter.product = product;
  if (["received", "processed", "failed"].includes(status)) filter.processingStatus = status;

  try {
    await connectDB();
    const events = await MaerskWebhookEvent.find(filter)
      .sort({ receivedAt: -1 })
      .limit(limit)
      .select("product eventId source eventType eventTime subscriptionReference receivedAt processingStatus payload")
      .lean();
    return NextResponse.json({ success: true, count: events.length, events });
  } catch (error) {
    console.error("[Maersk webhook inbox]", error);
    return NextResponse.json({ error: "Unable to read webhook inbox" }, { status: 500 });
  }
}
