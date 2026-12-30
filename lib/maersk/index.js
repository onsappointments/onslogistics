/**
 * Public server-side entry point for the Maersk integration foundation.
 * FCL and LCL remain separate product workflows and require their own scopes.
 */
export { getMaerskConfig, MAERSK_API_PATHS } from "./config";
export { getMaerskAccessToken } from "./oauth";
export { maerskRequest } from "./client";
