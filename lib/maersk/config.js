/**
 * Maersk integration configuration.
 * Credentials are server-only environment variables and must never be committed.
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
    clientId: process.env.MAERSK_CLIENT_ID?.trim() || null,
    clientSecret: process.env.MAERSK_CLIENT_SECRET?.trim() || null,
    // DCSA/Ocean products use the customer-identity token endpoint.
    tokenUrl: process.env.MAERSK_TOKEN_URL?.trim()
      || `${baseUrl}/customer-identity/oauth/v2/access_token`,
    // LCL Track & Trace publishes a distinct /oauth2/access_token endpoint.
    lclTokenUrl: process.env.MAERSK_LCL_TOKEN_URL?.trim()
      || `${baseUrl}/oauth2/access_token`,
  };
}

export const MAERSK_API_PATHS = Object.freeze({
  referenceData: "/reference-data",
  oceanTrackAndTrace: "/track-and-trace-private",
  lclTrackAndTrace: "/lcl-logistics",
  oceanBooking: "/booking/ocean/dcsa/v2",
  lclBooking: "/lcl-logistics/booking",
});
