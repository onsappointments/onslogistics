/**
 * Shared error type for carrier integrations. Keep provider details for
 * server-side diagnostics; do not expose raw payloads to browser clients.
 */
export class CarrierApiError extends Error {
  constructor(message, { carrier, status, code, details, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = "CarrierApiError";
    this.carrier = carrier || "unknown";
    this.status = status ?? null;
    this.code = code || "CARRIER_API_ERROR";
    this.details = details ?? null;
  }
}
