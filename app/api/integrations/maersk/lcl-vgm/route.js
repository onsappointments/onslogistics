import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import {
  createLclBooking, uploadLclBookingDocument,
  listLclExchangeDocuments, fetchLclExchangeDocument,
  submitMaerskVgm, getMaerskVgm,
} from "@/lib/maersk";

export const dynamic = "force-dynamic";
async function requireAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin";
}
function failure(error) {
  console.error("[Maersk standalone LCL/VGM]", error);
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : 502;
  return NextResponse.json({
    success: false,
    error: status === 502 ? "Maersk request could not be completed" : "Maersk rejected the request",
    upstreamStatus: status === 502 ? null : status,
  }, { status });
}

/** Admin-only standalone endpoint; it intentionally does not access ERP records. */
export async function GET(request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  const p = new URL(request.url).searchParams;
  const action = p.get("action");
  try {
    let result;
    if (action === "lcl-documents") {
      result = await listLclExchangeDocuments(p.get("bookingReference"), {
        requestor: p.get("requestor"), requestorParty: p.get("requestorParty") || undefined,
      });
    } else if (action === "lcl-document") {
      result = await fetchLclExchangeDocument(p.get("bookingReference"), p.get("documentType") || "BOOKING_CONFIRMATION", {
        requestor: p.get("requestor"), requestorParty: p.get("requestorParty") || undefined,
      });
    } else if (action === "vgm") {
      result = await getMaerskVgm({
        shipmentNumber: p.get("shipmentNumber"), containerNumber: p.get("containerNumber") || undefined,
        customerCode: p.get("customerCode"), brandCode: p.get("brandCode") || undefined,
      });
    } else return NextResponse.json({ error: "Unknown LCL/VGM action" }, { status: 400 });
    return NextResponse.json({ success: true, action, data: result.data });
  } catch (error) { return failure(error); }
}

export async function POST(request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  try {
    const body = await request.json();
    const { action, ...payload } = body;
    let result;
    if (action === "lcl-booking") result = await createLclBooking(payload);
    else if (action === "lcl-upload") result = await uploadLclBookingDocument(payload);
    else if (action === "vgm-submit") {
      const { shipmentNumber, containerNumber, customerCode, brandCode, terminalCode, vgm } = payload;
      result = await submitMaerskVgm({ shipmentNumber, containerNumber, customerCode, brandCode, terminalCode, payload: vgm });
    } else return NextResponse.json({ error: "Unknown LCL/VGM action" }, { status: 400 });
    // LCL booking 200 is receipt of request; VGM 202 is queued, not final confirmation.
    return NextResponse.json({ success: true, accepted: true, action, data: result.data }, { status: result.status || 200 });
  } catch (error) { return failure(error); }
}
