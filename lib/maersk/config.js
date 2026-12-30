/**
 * Maersk integration configuration.
 *
 * Keep credentials in deployment environment variables only. Never commit API
 * keys, OAuth secrets, or access tokens to the repository.
 */
const STAGE_BASE_URL = "https://api-stage.maersk.com";
const PRODUCTION_BASE_URL = "https://api.maersk.com";

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required Maersk environment variable: ${name}`);
  return value;
}

export function getMaerskConfig() {
  const environment = (process.env.MAERSK_ENVIRONMENT || "stage").toLowerCase();
  if (!["stage", "production"].includes(environment)) {
    throw new Error("MAERSK_ENVIRONMENT must be 'stage' or 'production'");
  }

  const baseUrl = environment === "production" ? PRODUCTION_BASE_URL : STAGE_BASE_URL;

  return {
    environment,
    baseUrl,
    consumerKey: requiredEnv("MAERSK_CONSUMER_KEY"),
    // OAuth credentials are optional for API-key-only reference-data endpoints.
    clientId: process.env.MAERSK_CLIENT_ID?.trim() || null,
    clientSecret: process.env.MAERSK_CLIENT_SECRET?.trim() || null,
    tokenUrl: process.env.MAERSK_TOKEN_URL?.trim()
      || `${baseUrl}/customer-identity/oauth/v2/access_token`,
  };
}

/**
 * API products may have different base paths and OAuth scopes. Keep these
 * values explicit at the call site rather than silently reusing a scope.
 */
export const MAERSK_API_PATHS = Object.freeze({
  referenceData: "/reference-data",
  oceanTrackAndTrace: "/track-and-trace-private",
  lclTrackAndTrace: "/",
  oceanBooking: "/booking/ocean/dcsa/v2",
  commercialSchedules: "/",
});
