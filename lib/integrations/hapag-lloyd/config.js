const ENVIRONMENTS = {
  mock: {
    baseUrl: "https://mock.api-portal.hlag.com/v1",
  },
  production: {
    baseUrl: "https://api.hlag.com/hlag/external/v1",
  },
};

export function getHapagLloydConfig() {
  const environment = (process.env.HAPAG_LLOYD_ENV || "mock").toLowerCase();
  const selected = ENVIRONMENTS[environment];

  if (!selected) {
    throw new Error("HAPAG_LLOYD_ENV must be either 'mock' or 'production'.");
  }

  return {
    environment,
    baseUrl: selected.baseUrl,
    clientId: process.env.HAPAG_LLOYD_CLIENT_ID,
    clientSecret: process.env.HAPAG_LLOYD_CLIENT_SECRET,
    timeoutMs: Number(process.env.HAPAG_LLOYD_TIMEOUT_MS || 15000),
  };
}

export function assertHapagLloydCredentials(config = getHapagLloydConfig()) {
  if (!config.clientId || !config.clientSecret) {
    const error = new Error("Hapag-Lloyd API credentials are not configured.");
    error.code = "HLAG_CREDENTIALS_MISSING";
    throw error;
  }
  return config;
}
