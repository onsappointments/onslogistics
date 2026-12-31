import { assertHapagLloydCredentials, getHapagLloydConfig } from "./config.js";

export class HapagLloydApiError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "HapagLloydApiError";
    this.code = details.code || "HLAG_UPSTREAM_ERROR";
    this.status = details.status || null;
    this.providerCorrelationReference = details.providerCorrelationReference || null;
    this.details = details.details || null;
    this.environment = details.environment || null;
    this.endpoint = details.endpoint || null;
  }
}

function safeMessage(payload, fallback) {
  if (payload && typeof payload === "object") {
    const firstError = Array.isArray(payload.errors) ? payload.errors[0] : null;
    return firstError?.errorCodeMessage || payload.statusCodeText || payload.message || fallback;
  }
  return fallback;
}

export async function hapagLloydGet(path, query = {}, options = {}) {
  const config = assertHapagLloydCredentials(getHapagLloydConfig());
  const url = new URL(path.replace(/^\/+/, ""), `${config.baseUrl}/`);

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "X-IBM-Client-Id": config.clientId,
        "X-IBM-Client-Secret": config.clientSecret,
        "API-Version": "1",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    const raw = await response.text();
    let payload = null;
    if (raw) {
      try {
        payload = JSON.parse(raw);
      } catch {
        payload = { rawResponse: raw.slice(0, 2000) };
      }
    }

    if (!response.ok) {
      throw new HapagLloydApiError(
        safeMessage(payload, `Hapag-Lloyd returned HTTP ${response.status}.`),
        {
          status: response.status,
          code: response.status === 429 ? "HLAG_RATE_LIMITED" : "HLAG_UPSTREAM_ERROR",
          providerCorrelationReference: payload?.providerCorrelationReference || response.headers.get("providerCorrelationReference"),
          details: payload,
          environment: config.environment,
          endpoint: url.pathname,
        }
      );
    }

    return {
      data: payload,
      metadata: {
        environment: config.environment,
        endpoint: url.pathname,
        apiVersion: response.headers.get("API-Version"),
        nextPageCursor: response.headers.get("Next-Page-Cursor"),
        providerCorrelationReference: response.headers.get("providerCorrelationReference"),
      },
    };
  } catch (error) {
    if (error instanceof HapagLloydApiError) throw error;
    if (error?.name === "AbortError") {
      throw new HapagLloydApiError("Hapag-Lloyd request timed out.", {
        code: "HLAG_TIMEOUT",
        environment: config.environment,
        endpoint: url.pathname,
      });
    }
    throw new HapagLloydApiError("Unable to reach Hapag-Lloyd API.", {
      code: "HLAG_NETWORK_ERROR",
      environment: config.environment,
      endpoint: url.pathname,
    });
  } finally {
    clearTimeout(timeout);
  }
}
