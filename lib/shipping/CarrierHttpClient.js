import { CarrierApiError } from "./CarrierApiError";

/**
 * Shared server-side HTTP transport. Authentication is injected because each
 * carrier/product may use a different grant, scope, token lifetime or headers.
 * Never place credentials in client components or source control.
 */
export class CarrierHttpClient {
  constructor({ carrier, baseUrl, getHeaders, timeoutMs = 15000 }) {
    if (!baseUrl) throw new Error(carrier + " API base URL is not configured");
    this.carrier = carrier;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.getHeaders = getHeaders || (async () => ({}));
    this.timeoutMs = timeoutMs;
  }

  async request(path, { method = "GET", query, body, headers = {} } = {}) {
    if (!path || typeof path !== "string") throw new TypeError("A carrier endpoint path is required");
    const url = new URL(this.baseUrl + "/" + path.replace(/^\/+/, ""));
    for (const [key, value] of Object.entries(query || {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const authHeaders = await this.getHeaders();
      const response = await fetch(url, {
        method,
        headers: {
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...authHeaders,
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });

      const raw = await response.text();
      let data = null;
      if (raw) {
        try { data = JSON.parse(raw); } catch { data = raw; }
      }
      if (!response.ok) {
        throw new CarrierApiError(this.carrier + " API request failed with HTTP " + response.status, {
          carrier: this.carrier, status: response.status, code: "CARRIER_HTTP_ERROR", details: data,
        });
      }
      return data;
    } catch (error) {
      if (error instanceof CarrierApiError) throw error;
      const timedOut = error?.name === "AbortError";
      throw new CarrierApiError(
        timedOut ? this.carrier + " API request timed out" : this.carrier + " API request could not be completed",
        { carrier: this.carrier, code: timedOut ? "CARRIER_TIMEOUT" : "CARRIER_NETWORK_ERROR", cause: error }
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
