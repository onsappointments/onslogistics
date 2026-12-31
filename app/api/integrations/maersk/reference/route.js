import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import {
  searchMaerskLocations,
  getMaerskLocation,
  searchMaerskVessels,
  searchMaerskBookingOffices,
  searchMaerskCommodities,
  getMaerskShipmentDeadlines,
} from "@/lib/maersk";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin" ? session : null;
}

export async function GET(request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Admin access required" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const action = params.get("action");
  const value = (key) => params.get(key) || undefined;

  try {
    let result;
    switch (action) {
      case "locations":
        result = await searchMaerskLocations({
          locationType: value("locationType"), countryCode: value("countryCode"),
          countryName: value("countryName"), cityName: value("cityName"),
          UNLocationCode: value("UNLocationCode"), limit: value("limit") || "25",
          page: value("page"),
        });
        break;
      case "location":
        result = await getMaerskLocation(value("carrierGeoID"), {
          isRequiredAlias: value("isRequiredAlias") === "true",
        });
        break;
      case "vessels":
        result = await searchMaerskVessels({
          vesselNames: value("vesselNames"), vesselIMONumbers: value("vesselIMONumbers"),
          carrierVesselCodes: value("carrierVesselCodes"), vesselFlagCodes: value("vesselFlagCodes"),
        });
        break;
      case "booking-offices":
        result = await searchMaerskBookingOffices({
          carrierCode: value("carrierCode"), officeName: value("officeName"),
          officeUNLocationCode: value("officeUNLocationCode"), page: value("page"),
        });
        break;
      case "commodities":
        result = await searchMaerskCommodities({
          commodityName: value("commodityName"), cargoType: value("cargoType"),
          commodityCode: value("commodityCode"), hsCommodityCode: value("hsCommodityCode"),
        });
        break;
      case "deadlines":
        result = await getMaerskShipmentDeadlines({
          vesselIMONumber: value("vesselIMONumber"), voyage: value("voyage"),
          UNLocationCode: value("UNLocationCode"), ISOCountryCode: value("ISOCountryCode"),
          portOfLoad: value("portOfLoad"),
        });
        break;
      default:
        return NextResponse.json({ error: "Unknown reference action" }, { status: 400 });
    }
    return NextResponse.json({ success: true, action, environment: process.env.MAERSK_ENVIRONMENT || "stage", data: result.data, nextPage: result.headers.get("Next-Page") || null }, { status: 200 });
  } catch (error) {
    console.error("[Maersk reference API]", error);
    return NextResponse.json({
      success: false, error: "Maersk request could not be completed",
      upstreamStatus: Number.isInteger(error?.status) && error.status >= 400 && error.status < 600 ? error.status : null, 
    }, { status: error.status && error.status >= 400 && error.status < 600 ? error.status : 502 });
  }
}
