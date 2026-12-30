/**
 * Shared server-side HTTP client for Maersk APIs.
 * Use API-key auth for Consumer-Key-only products and OAuth plus an explicit,
 * provisioned product scope for OAuth products. Never infer or reuse scopes.
 */
import { getMaerskConfig } from "./config";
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
    requestHeaders.Authorization = `Bearer ${await getMaerskAccessToken(scope)}`;
  } else if (auth !== "api-key") {
    throw new Error(`Unsupported Maersk auth strategy: ${auth}`);
  }

  if (apiVersion) requestHeaders["API-Version"] = apiVersion;
  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";

  const url = new URL(joinUrl(config.baseUrl, apiPath, endpoint));
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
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
    throw error;
  }
  return { status: response.status, data, headers: response.headers };
}
