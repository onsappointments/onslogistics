/**
 * Typed-by-convention product adapters for the Maersk APIs reviewed in the
 * supplied OpenAPI files. These wrappers deliberately expose only documented
 * query fields and keep FCL and LCL tracking separate.
 */
import { MAERSK_API_PATHS } from "./config";
import { maerskRequest } from "./client";

export function searchMaerskLocations(filters = {}) {
  const allowed = [
    "locationType", "countryCode", "countryName", "cityName",
    "UNRegionCode", "UNLocationCode", "vesselOperatorCarrierCode",
    "sort", "limit", "page",
  ];
  const query = Object.fromEntries(
    allowed.filter((key) => filters[key] !== undefined).map((key) => [key, filters[key]])
  );
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.referenceData,
    endpoint: "locations",
    auth: "api-key",
    query,
  });
}

export function getMaerskLocation(carrierGeoID, { isRequiredAlias = false } = {}) {
  if (!/^[0-9a-zA-Z]{13}$/.test(carrierGeoID || "")) {
    throw new Error("carrierGeoID must be a 13-character Maersk Geo ID");
  }
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.referenceData,
    endpoint: `carrier-locations/${encodeURIComponent(carrierGeoID)}`,
    auth: "api-key",
    query: { isRequiredAlias },
  });
}

/**
 * Booking office lookup is required by the FCL DCSA booking workflow.
 * Maersk requires a carrier code and at least one office name/UN location filter.
 */
export function searchMaerskBookingOffices({ carrierCode, officeName, officeUNLocationCode, page } = {}) {
  if (!carrierCode) throw new Error("carrierCode is required for booking office lookup");
  if (!officeName && !officeUNLocationCode) {
    throw new Error("Provide officeName or officeUNLocationCode");
  }
  return maerskRequest({
    endpoint: "booking-offices",
    auth: "api-key",
    query: { carrierCode, officeName, officeUNLocationCode, page },
  });
}

export function searchMaerskCommodities(filters = {}) {
  const allowed = ["commodityName", "cargoType", "commodityCode", "hsCommodityCode"];
  const query = Object.fromEntries(
    allowed.filter((key) => filters[key] !== undefined).map((key) => [key, filters[key]])
  );
  if (query.commodityCode && (query.commodityName || query.hsCommodityCode)) {
    throw new Error("commodityCode cannot be combined with commodityName or hsCommodityCode");
  }
  return maerskRequest({
    endpoint: "commodity-classifications",
    auth: "api-key",
    query,
  });
}

/**
 * Deadlines are calculated for a vessel/voyage and load location, not from
 * an ONS estimated departure date alone.
 */
export function getMaerskShipmentDeadlines({
  vesselIMONumber,
  voyage,
  UNLocationCode,
  ISOCountryCode,
  portOfLoad,
} = {}) {
  if (!vesselIMONumber || !voyage) {
    throw new Error("vesselIMONumber and voyage are required");
  }
  if (!UNLocationCode && !(ISOCountryCode && portOfLoad)) {
    throw new Error("Provide UNLocationCode or both ISOCountryCode and portOfLoad");
  }
  return maerskRequest({
    endpoint: "shipment-deadlines",
    auth: "api-key",
    query: { vesselIMONumber, voyage, UNLocationCode, ISOCountryCode, portOfLoad },
  });
}

export function searchMaerskVessels(filters = {}) {
  const allowed = ["vesselIMONumbers", "carrierVesselCodes", "vesselNames", "vesselFlagCodes"];
  const query = Object.fromEntries(
    allowed.filter((key) => filters[key] !== undefined).map((key) => [key, filters[key]])
  );
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.referenceData,
    endpoint: "vessels",
    auth: "api-key",
    query,
  });
}

/**
 * FCL/DCSA ocean events. At least one documented shipment reference is required.
 * The Maersk OAuth client must be authorised for the shipment's customer code.
 */
export function getOceanTrackingEvents({
  carrierBookingReference,
  transportDocumentReference,
  equipmentReference,
  scope = process.env.MAERSK_OCEAN_TRACKING_SCOPE,
}) {
  if (!carrierBookingReference && !transportDocumentReference && !equipmentReference) {
    throw new Error("Provide carrierBookingReference, transportDocumentReference, or equipmentReference");
  }
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.oceanTrackAndTrace,
    endpoint: "events",
    auth: "oauth",
    scope: scope || undefined,
    query: { carrierBookingReference, transportDocumentReference, equipmentReference },
  });
}

/**
 * LCL tracking uses its own /lcl-logistics product endpoint and OAuth token URL.
 * Its OpenAPI security declaration has no named scopes, so do not send a scope
 * unless Maersk explicitly provisions one for the account.
 */
export function getLclTrackingEvents(transportDocumentNumber, {
  scope = process.env.MAERSK_LCL_TRACKING_SCOPE,
} = {}) {
  if (!/^[A-Z0-9]{1,20}$/i.test(transportDocumentNumber || "")) {
    throw new Error("Invalid LCL transport document number");
  }
  const config = process.env.MAERSK_ENVIRONMENT === "production"
    ? "https://api.maersk.com/oauth2/access_token"
    : "https://api-stage.maersk.com/oauth2/access_token";

  return maerskRequest({
    apiPath: MAERSK_API_PATHS.lclTrackAndTrace,
    endpoint: `tracking/${encodeURIComponent(transportDocumentNumber)}`,
    auth: "oauth",
    scope: scope || undefined,
    tokenUrl: process.env.MAERSK_LCL_TOKEN_URL || config,
  });
}


/**
 * Submit an FCL booking request using the DCSA Ocean Booking v2 contract.
 * Maersk accepts the request asynchronously (202); callers must poll the
 * returned carrier booking reference using getOceanBooking().
 */
export function createOceanBooking(payload, { scope = process.env.MAERSK_OCEAN_BOOKING_SCOPE } = {}) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("A DCSA booking request object is required");
  }
  const hasContract = Boolean(payload.serviceContractReference);
  const hasSpot = Boolean(payload.contractQuotationReference);
  if (hasContract === hasSpot) {
    throw new Error("Provide exactly one of serviceContractReference or contractQuotationReference");
  }
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.oceanBooking,
    endpoint: "bookings",
    method: "POST",
    auth: "oauth",
    scope: scope || undefined,
    apiVersion: "2",
    body: payload,
  });
}

/** Poll an asynchronous DCSA Ocean Booking v2 request by booking reference. */
export function getOceanBooking(bookingReference, {
  scope = process.env.MAERSK_OCEAN_BOOKING_SCOPE,
} = {}) {
  if (!bookingReference || !/^[A-Za-z0-9-]{6,100}$/.test(bookingReference)) {
    throw new Error("A valid bookingReference is required");
  }
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.oceanBooking,
    endpoint: `bookings/${encodeURIComponent(bookingReference)}`,
    auth: "oauth",
    scope: scope || undefined,
    apiVersion: "2",
  });
}


/**
 * DCSA Commercial Schedules API. This is schedule/routing information only;
 * it does not return a freight rate or constitute a booking quotation.
 * Maersk applies a relatively tight request quota to this product.
 */
const COMMERCIAL_SCHEDULES_PATH = "/ocean/commercial-schedules/dcsa";

function commercialScheduleRequest(endpoint, filters = {}) {
  const allowed = [
    "UNLocationCode", "facilitySMDGCode", "vesselOperatorCarrierCode",
    "carrierServiceCode", "carrierVoyageNumber", "startDate", "endDate",
    "date", "responseScope", "page", "limit", "sort",
  ];
  const query = Object.fromEntries(
    allowed.filter((key) => filters[key] !== undefined && filters[key] !== "")
      .map((key) => [key, filters[key]])
  );
  return maerskRequest({
    apiPath: COMMERCIAL_SCHEDULES_PATH,
    endpoint,
    auth: "api-key",
    query,
  });
}

export function getMaerskActivePorts(filters = {}) {
  return commercialScheduleRequest("v1/active-ports", filters);
}

export function getMaerskActiveVessels(filters = {}) {
  return commercialScheduleRequest("v1/active-vessels", filters);
}

export function getMaerskPointToPointRoutes(filters = {}) {
  if (!filters.placeOfReceipt && !filters.portOfLoading && !filters.portOfDischarge && !filters.placeOfDelivery
      && !filters.origin && !filters.destination) {
    throw new Error("Provide route origin/destination fields supported by your Commercial Schedules subscription");
  }
  return commercialScheduleRequest("v1/point-to-point-routes", filters);
}

export function getMaerskPortSchedules(filters = {}) {
  if (!filters.UNLocationCode && !filters.facilitySMDGCode) {
    throw new Error("UNLocationCode or facilitySMDGCode is required for port schedules");
  }
  return commercialScheduleRequest("v1/port-schedules", filters);
}

export function getMaerskVesselSchedules(filters = {}) {
  if (!filters.vesselOperatorCarrierCode && !filters.carrierServiceCode && !filters.carrierVoyageNumber) {
    throw new Error("Provide vessel operator, carrier service, or carrier voyage filter");
  }
  return commercialScheduleRequest("v1/vessel-schedules", filters);
}
