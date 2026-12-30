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
