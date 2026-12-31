import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verify Maersk's documented Sign header against the exact raw request bytes.
 * Never parse/re-serialize JSON before checking HMAC: whitespace is signed too.
 */
export function verifyMaerskWebhookSignature(rawBody, signHeader, secret) {
  if (!secret || !signHeader || typeof rawBody !== "string") return false;
  const match = signHeader.trim().match(/^(?:HmacSHA256|HMAC-SHA256)\s+([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) return false;

  const supplied = Buffer.from(match[1], "base64");
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest();
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

/** Validate the required CloudEvents envelope fields before persisting it. */
export function validateMaerskCloudEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) return "Body must be a JSON object";
  for (const key of ["specversion", "id", "source", "type", "time", "datacontenttype", "subscriptionReference", "data"]) {
    if (event[key] === undefined || event[key] === null || event[key] === "") {
      return `Missing CloudEvent field: ${key}`;
    }
  }
  if (event.specversion !== "1.0") return "Unsupported CloudEvents specversion";
  if (typeof event.id !== "string" || !event.id.trim() || event.id.length > 100) return "Invalid CloudEvent id";
  if (typeof event.source !== "string" || !event.source.trim() || event.source.length > 4096) return "Invalid CloudEvent source";
  if (typeof event.type !== "string" || !event.type.trim() || event.type.length > 255) return "Invalid CloudEvent type";
  if (typeof event.time !== "string" || Number.isNaN(Date.parse(event.time))) return "Invalid CloudEvent time";
  if (typeof event.datacontenttype !== "string" || !event.datacontenttype.trim()) return "Invalid CloudEvent datacontenttype";
  if (typeof event.subscriptionReference !== "string" || !event.subscriptionReference.trim()) return "Invalid CloudEvent subscriptionReference";
  if (!event.data || typeof event.data !== "object" || Array.isArray(event.data)) return "Invalid CloudEvent data";
  return null;
}
