import { CarrierHttpClient } from "../CarrierHttpClient";

/**
 * Maersk adapter foundation.
 * Product approval does not define endpoint paths, OAuth parameters, scopes,
 * required headers, or response schemas. Those must come from the portal docs.
 */
export function createMaerskClient({ getHeaders, timeoutMs } = {}) {
  const baseUrl = process.env.MAERSK_API_BASE_URL;
  if (!baseUrl) throw new Error("Missing MAERSK_API_BASE_URL server environment variable");
  return new CarrierHttpClient({ carrier: "Maersk", baseUrl, getHeaders, timeoutMs });
}

/**
 * Named methods mirror the six approved product areas. Configure endpointPaths
 * only with exact paths from the relevant Maersk API specifications.
 */
export function createMaerskProductAdapter({ getHeaders, endpointPaths = {} } = {}) {
  const client = createMaerskClient({ getHeaders });
  return {
    locations: (params) => callConfigured(client, endpointPaths.locations, params),
    commodities: (params) => callConfigured(client, endpointPaths.commodities, params),
    vessels: (params) => callConfigured(client, endpointPaths.vessels, params),
    schedules: (params) => callConfigured(client, endpointPaths.schedules, params),
    deadlines: (params) => callConfigured(client, endpointPaths.deadlines, params),
    bookingOffices: (params) => callConfigured(client, endpointPaths.bookingOffices, params),
  };
}

function callConfigured(client, path, params) {
  if (!path) throw new Error("Maersk endpoint path is not configured; use the exact path from its approved API specification.");
  return client.request(path, params);
}
