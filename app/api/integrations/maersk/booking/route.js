import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { createOceanBooking, getOceanBooking } from "@/lib/maersk";

export const dynamic = "force-dynamic";

async function isAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin";
}

export async function GET(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  const reference = new URL(request.url).searchParams.get("bookingReference");
  try {
    const result = await getOceanBooking(reference);
    return NextResponse.json({ success: true, data: result.data });
  } catch (error) {
    console.error("[Maersk booking status]", error);
    return NextResponse.json({ success: false, error: "Maersk request could not be completed", upstreamStatus: Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : null,  }, { status: error.status || 502 });
  }
}

export async function POST(request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  try {
    const payload = await request.json();
    const result = await createOceanBooking(payload);
    // Booking creation is asynchronous. A 202 is an acknowledgement, not a confirmation.
    return NextResponse.json({ success: true, accepted: true, data: result.data }, { status: result.status || 202 });
  } catch (error) {
    console.error("[Maersk booking create]", error);
    return NextResponse.json({ success: false, error: "Maersk request could not be completed", upstreamStatus: Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : null,  }, { status: error.status || 502 });
  }
}
