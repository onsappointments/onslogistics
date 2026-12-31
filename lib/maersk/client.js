/**
 * Shared server-side HTTP client for Maersk APIs.
 * Select API-key auth for Consumer-Key-only products, or OAuth with the
 * product's exact token URL and provisioned scope. Never infer a scope.
 */
import { getMaerskConfig, MAERSK_API_PATHS } from "./config";
import { getMaerskAccessToken } from "./oauth";

function joinUrl(baseUrl, apiPath, endpoint) {
  const path = [apiPath, endpoint]
    .filter(Boolean)
    .map((part) => String(part).replace(/^\/+|\/+$/g, ""))
    .join("/");
  return new URL(`/${path}`, baseUrl).toString();
}

export async function maerskRequest({
  apiPath = "",
  endpoint,
  method = "GET",
  auth = "api-key",
  scope,
  tokenUrl,
  apiVersion,
  query,
  body,
  headers = {},
  signal,
}) {
  if (!endpoint) throw new Error("Maersk endpoint is required");
  const config = getMaerskConfig();
  const requestHeaders = {
    Accept: "application/json",
    "Consumer-Key": config.consumerKey,
    ...headers,
  };

  if (auth === "oauth") {
    const resolvedTokenUrl = tokenUrl || (apiPath === MAERSK_API_PATHS.lclBooking || apiPath === MAERSK_API_PATHS.lclTrackAndTrace ? config.lclTokenUrl : config.tokenUrl);
    requestHeaders.Authorization = `Bearer ${await getMaerskAccessToken({ scope, tokenUrl: resolvedTokenUrl })}`;
  } else if (auth !== "api-key") {
    throw new Error(`Unsupported Maersk auth strategy: ${auth}`);
  }
  if (apiVersion) requestHeaders["API-Version"] = apiVersion;
  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";

  const url = new URL(joinUrl(config.baseUrl, apiPath, endpoint));
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
      }
    }
  }

  const response = await fetch(url, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const raw = await response.text();
  let data = null;
  if (raw) {
    try { data = JSON.parse(raw); } catch { data = raw; }
  }
  if (!response.ok) {
    const error = new Error(`Maersk API request failed (HTTP ${response.status})`);
    error.status = response.status;
    error.data = data;
    // Keep response headers available for safe server-side diagnostics.
    error.responseHeaders = response.headers;
    error.endpoint = `${url.origin}${url.pathname}`;
    error.environment = config.environment;
    throw error;
  }
  return { status: response.status, data, headers: response.headers };
}
