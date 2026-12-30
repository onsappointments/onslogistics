import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { getOceanTrackingEvents, getLclTrackingEvents } from "@/lib/maersk";

export const dynamic = "force-dynamic";

/** Standalone tracking test endpoint; it intentionally does not touch ERP Jobs. */
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const mode = params.get("mode");
  try {
    let result;
    if (mode === "lcl") {
      result = await getLclTrackingEvents(params.get("documentNumber"));
    } else if (mode === "fcl") {
      result = await getOceanTrackingEvents({
        carrierBookingReference: params.get("carrierBookingReference") || undefined,
        transportDocumentReference: params.get("transportDocumentReference") || undefined,
        equipmentReference: params.get("equipmentReference") || undefined,
      });
    } else {
      return NextResponse.json({ error: "mode must be fcl or lcl" }, { status: 400 });
    }
    return NextResponse.json({ success: true, mode, data: result.data });
  } catch (error) {
    console.error("[Maersk tracking API]", error);
    return NextResponse.json({
      success: false, error: error.message || "Maersk tracking failed",
      upstreamStatus: error.status || null, details: error.data || null,
    }, { status: error.status && error.status >= 400 && error.status < 600 ? error.status : 502 });
  }
}
