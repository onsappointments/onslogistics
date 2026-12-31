import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { getMaerskConfig } from "@/lib/maersk/config";
import {
  getMaerskActivePorts,
  getMaerskActiveVessels,
  getMaerskPointToPointRoutes,
  getMaerskPortSchedules,
  getMaerskVesselSchedules,
} from "@/lib/maersk";

export const dynamic = "force-dynamic";

const ENDPOINTS = {
  "active-ports": "/ocean/commercial-schedules/dcsa/v1/active-ports",
  "active-vessels": "/ocean/commercial-schedules/dcsa/v1/active-vessels",
  "point-to-point": "/ocean/commercial-schedules/dcsa/v1/point-to-point-routes",
  "port-schedules": "/ocean/commercial-schedules/dcsa/v1/port-schedules",
  "vessel-schedules": "/ocean/commercial-schedules/dcsa/v1/vessel-schedules",
};

function safeUpstreamMessage(data) {
  if (typeof data === "string") {
    const plain = data.replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ").trim();
    return (plain || "Maersk returned a non-JSON error response").slice(0, 1200);
  }
  if (data && typeof data === "object") {
    const message = data.message || data.detail || data.title || data.error;
    if (typeof message === "string") return message.replace(/(consumer-key|authorization|token|secret)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]").slice(0, 1200);
    return "Maersk returned a structured error response without a message.";
  }
  return null;
}

/** Admin-only diagnostics and read-only DCSA commercial schedule requests. */
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const action = params.get("action");
  const endpointPath = ENDPOINTS[action];
  if (!endpointPath) return NextResponse.json({ error: "Unknown schedules action" }, { status: 400 });

  const filters = Object.fromEntries(params.entries());
  delete filters.action;
  const startedAt = Date.now();
  let environment = process.env.MAERSK_ENVIRONMENT || "stage";

  try {
    environment = getMaerskConfig().environment;
    let result;
    switch (action) {
      case "active-ports": result = await getMaerskActivePorts(filters); break;
      case "active-vessels": result = await getMaerskActiveVessels(); break;
      case "point-to-point": result = await getMaerskPointToPointRoutes(filters); break;
      case "port-schedules": result = await getMaerskPortSchedules(filters); break;
      case "vessel-schedules": result = await getMaerskVesselSchedules(filters); break;
    }

    const nextPageCursor = result.headers.get("Next-Page-Cursor") || null;
    return NextResponse.json({
      success: true,
      action,
      environment,
      endpoint: endpointPath,
      data: result.data,
      nextPageCursor,
      diagnostics: {
        upstreamStatus: result.status,
        durationMs: Date.now() - startedAt,
      },
    });
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : null;
    const upstreamMessage = safeUpstreamMessage(error?.data);
    const requestId = error?.responseHeaders?.get?.("x-request-id")
      || error?.responseHeaders?.get?.("x-correlation-id")
      || error?.responseHeaders?.get?.("traceparent")
      || null;

    // Never log query values, request headers, tokens, Consumer-Key, or secrets.
    console.error("[Maersk schedules diagnostic]", JSON.stringify({
      action,
      environment,
      endpoint: endpointPath,
      status,
      message: error?.message || "Unknown Maersk error",
      upstreamMessage,
      contentType: error?.responseHeaders?.get?.("content-type") || null,
      requestId,
      durationMs: Date.now() - startedAt,
    }));

    return NextResponse.json({
      success: false,
      action,
      environment,
      endpoint: endpointPath,
      error: "Maersk request could not be completed",
      upstreamStatus: status,
      upstreamMessage,
      requestId,
    }, { status: status || 502 });
  }
}
