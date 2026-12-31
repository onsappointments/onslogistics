import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import {
  getMaerskActivePorts,
  getMaerskActiveVessels,
  getMaerskPointToPointRoutes,
  getMaerskPortSchedules,
  getMaerskVesselSchedules,
} from "@/lib/maersk";

export const dynamic = "force-dynamic";

/** Keep this workbench endpoint admin-only; all Maersk credentials stay server-side. */
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const action = params.get("action");
  const filters = Object.fromEntries(params.entries());
  delete filters.action;

  try {
    let result;
    switch (action) {
      case "active-ports": result = await getMaerskActivePorts(filters); break;
      case "active-vessels": result = await getMaerskActiveVessels(filters); break;
      case "point-to-point": result = await getMaerskPointToPointRoutes(filters); break;
      case "port-schedules": result = await getMaerskPortSchedules(filters); break;
      case "vessel-schedules": result = await getMaerskVesselSchedules(filters); break;
      default: return NextResponse.json({ error: "Unknown schedules action" }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      action,
      environment: process.env.MAERSK_ENVIRONMENT || "stage",
      data: result.data,
      nextPage: result.headers.get("Next-Page") || null,
    });
  } catch (error) {
    // Log the upstream response body in a readable form for Stage diagnostics.
    // Do not log request headers, tokens, or Consumer-Key credentials.
    console.error(
      "[Maersk schedules API]",
      JSON.stringify({
        message: error?.message || "Unknown Maersk error",
        status: error?.status ?? null,
        data: error?.data ?? null,
      }, null, 2)
    );

    return NextResponse.json({
      success: false,
      error: "Maersk request could not be completed",
      upstreamStatus: Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : null,
    }, { status: error.status && error.status >= 400 && error.status < 600 ? error.status : 502 });
  }
}
