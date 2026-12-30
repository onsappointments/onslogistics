/**
 * Maersk OAuth client-credentials helper.
 * Tokens are cached per environment and product scope until shortly before expiry.
 * Serverless instances have independent caches; this is safe but not globally deduplicated.
 */
import { getMaerskConfig } from "./config";

const tokenCache = new Map();

export async function getMaerskAccessToken(scope) {
  if (!scope || typeof scope !== "string") throw new Error("A Maersk OAuth scope is required");
  const config = getMaerskConfig();
  if (!config.clientId || !config.clientSecret) {
    throw new Error("MAERSK_CLIENT_ID and MAERSK_CLIENT_SECRET are required for OAuth APIs");
  }

  const cacheKey = `${config.environment}:${scope}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;

  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "client_credentials",
    scope,
  });
  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: {
      "Consumer-Key": config.consumerKey,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    throw new Error(`Maersk OAuth token request failed (HTTP ${response.status})`);
  }

  const expiresIn = Number(payload.expires_in) || 300;
  tokenCache.set(cacheKey, { value: payload.access_token, expiresAt: Date.now() + expiresIn * 1000 });
  return payload.access_token;
}
