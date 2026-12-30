/**
 * Maersk OAuth client-credentials helper.
 * Tokens are cached by environment, endpoint, and scope. Serverless instances
 * keep independent caches, which may cause occasional duplicate token requests.
 */
import { getMaerskConfig } from "./config";

const tokenCache = new Map();

export async function getMaerskAccessToken({ scope, tokenUrl } = {}) {
  const config = getMaerskConfig();
  if (!config.clientId || !config.clientSecret) {
    throw new Error("MAERSK_CLIENT_ID and MAERSK_CLIENT_SECRET are required for OAuth APIs");
  }

  const resolvedTokenUrl = tokenUrl || config.tokenUrl;
  const cacheKey = `${config.environment}:${resolvedTokenUrl}:${scope || "no-scope"}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;

  const form = {
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: "client_credentials",
  };
  // Some Maersk product specs define no OAuth scopes. Only send scope when
  // Maersk has explicitly provisioned one for the selected API product.
  if (scope) form.scope = scope;

  const response = await fetch(resolvedTokenUrl, {
    method: "POST",
    headers: {
      "Consumer-Key": config.consumerKey,
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams(form),
    cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    throw new Error(`Maersk OAuth token request failed (HTTP ${response.status})`);
  }

  const expiresIn = Number(payload.expires_in) || 300;
  tokenCache.set(cacheKey, {
    value: payload.access_token,
    expiresAt: Date.now() + expiresIn * 1000,
  });
  return payload.access_token;
}
