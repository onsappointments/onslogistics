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
    "carrierServiceCode", "carrierVoyageNumber", "date", "responseScope",
    "page", "limit", "sort", "placeOfReceipt", "placeOfDelivery",
    "departureStartDate", "departureEndDate", "maxTranshipment",
    "countryCodes", "carrierCodes",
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
  if (!filters.placeOfReceipt || !filters.placeOfDelivery) {
    throw new Error("placeOfReceipt and placeOfDelivery UN/LOCODE values are required");
  }
  return commercialScheduleRequest("v1/point-to-point-routes", filters);
}

export function getMaerskPortSchedules(filters = {}) {
  if (!filters.UNLocationCode || !filters.date) {
    throw new Error("UNLocationCode and date are required for port schedules");
  }
  return commercialScheduleRequest("v1/port-schedules", filters);
}

export function getMaerskVesselSchedules(filters = {}) {
  if (!filters.vesselOperatorCarrierCode && !filters.carrierServiceCode && !filters.carrierVoyageNumber) {
    throw new Error("Provide vessel operator, carrier service, or carrier voyage filter");
  }
  return commercialScheduleRequest("v1/vessel-schedules", filters);
}


/**
 * LCL Booking API adapters. The supplied LCL OpenAPI server base is
 * /lcl-logistics/booking; booking acknowledgement is asynchronous.
 */
const LCL_BOOKING_API_VERSION = "1.0.0";
function lclBookingRequest(endpoint, options = {}) {
  return maerskRequest({
    apiPath: MAERSK_API_PATHS.lclBooking,
    endpoint,
    auth: "oauth",
    tokenUrl: process.env.MAERSK_LCL_TOKEN_URL || undefined,
    scope: process.env.MAERSK_LCL_BOOKING_SCOPE || undefined,
    apiVersion: LCL_BOOKING_API_VERSION,
    ...options,
  });
}

export function createLclBooking(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("A complete LCL BookingRequest object is required");
  }
  return lclBookingRequest("v3/external/bookings", { method: "POST", body: payload });
}

export function uploadLclBookingDocument(payload) {
  const required = ["documentContent", "bookingReference", "businessType", "channel", "documentMetadata"];
  if (!payload || required.some((key) => payload[key] === undefined)) {
    throw new Error("LCL document upload requires content, booking reference, businessType, channel and documentMetadata");
  }
  if (payload.businessType !== "LCL" || payload.channel !== "EXTERNAL") {
    throw new Error("LCL document upload must use businessType=LCL and channel=EXTERNAL");
  }
  return lclBookingRequest("documents", { method: "POST", body: payload });
}

export function listLclExchangeDocuments(bookingReference, query = {}) {
  if (!/^[A-Za-z0-9]{10,20}$/.test(bookingReference || "")) {
    throw new Error("LCL booking reference must be 10–20 alphanumeric characters");
  }
  const required = ["requestor", "platform", "channel"];
  if (required.some((key) => !query[key])) throw new Error("requestor, platform and channel are required");
  return lclBookingRequest(`documents/exchange/${encodeURIComponent(bookingReference)}`, {
    query: { bookingReferenceType: "MBN_NUMBER", platform: "LCL", channel: "EXTERNAL", ...query },
  });
}

export function fetchLclExchangeDocument(bookingReference, requestedDocumentType, query = {}) {
  if (!/^[A-Za-z0-9]{10,20}$/.test(bookingReference || "")) {
    throw new Error("LCL booking reference must be 10–20 alphanumeric characters");
  }
  if (requestedDocumentType !== "BOOKING_CONFIRMATION") {
    throw new Error("Only BOOKING_CONFIRMATION is documented for external fetch");
  }
  if (!query.requestor) throw new Error("requestor is required");
  return lclBookingRequest(
    `documents/exchange/${encodeURIComponent(bookingReference)}/${encodeURIComponent(requestedDocumentType)}`,
    { query: { bookingReferenceType: "MBN_NUMBER", platform: "LCL", channel: "EXTERNAL", ...query } }
  );
}

/** VGM PUT returns 202 for queue acceptance; verify using getMaerskVgm(). */
export function submitMaerskVgm({ shipmentNumber, containerNumber, customerCode, brandCode, terminalCode, payload }) {
  if (!shipmentNumber || !/^[A-Z0-9]{4}[0-9]{7}$/.test(containerNumber || "")) {
    throw new Error("Valid shipmentNumber and ISO-6346 containerNumber are required");
  }
  if (!payload || !payload.vgmSource || payload.vgm === undefined || !payload.vgmUnit || !payload.vgmMethod) {
    throw new Error("VGM requires vgmSource, vgm, vgmUnit and vgmMethod");
  }
  if (payload.vgmSource === "Shipper" && !customerCode) throw new Error("customerCode is required for Shipper VGM");
  if (payload.vgmSource === "Terminal" && !terminalCode) throw new Error("terminalCode is required for Terminal VGM");
  return maerskRequest({
    endpoint: `vgm/shipments/${encodeURIComponent(shipmentNumber)}/containers/${encodeURIComponent(containerNumber)}`,
    method: "PUT",
    auth: "oauth",
    scope: process.env.MAERSK_VGM_SCOPE || undefined,
    query: { customerCode, brandCode, terminalCode },
    body: payload,
  });
}

export function getMaerskVgm({ shipmentNumber, containerNumber, customerCode, brandCode }) {
  if (!shipmentNumber || !customerCode) throw new Error("shipmentNumber and customerCode are required");
  return maerskRequest({
    endpoint: `vgm/shipments/${encodeURIComponent(shipmentNumber)}/containers`,
    auth: "oauth",
    scope: process.env.MAERSK_VGM_SCOPE || undefined,
    query: { containerNumber, customerCode, brandCode },
  });
}
