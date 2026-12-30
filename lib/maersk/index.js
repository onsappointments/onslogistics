/**
 * Public server-side entry point for the Maersk integration foundation.
 * Keep product adapters in server-only modules; do not import into client UI.
 */
export { getMaerskConfig, MAERSK_API_PATHS } from "./config";
export { getMaerskAccessToken } from "./oauth";
export { maerskRequest } from "./client";
export {
  searchMaerskLocations,
  getMaerskLocation,
  searchMaerskVessels,
  searchMaerskBookingOffices,
  searchMaerskCommodities,
  getMaerskShipmentDeadlines,
  getOceanTrackingEvents,
  getLclTrackingEvents,
  createOceanBooking,
  getOceanBooking,
  getMaerskActivePorts,
  getMaerskActiveVessels,
  getMaerskPointToPointRoutes,
  getMaerskPortSchedules,
  getMaerskVesselSchedules,
} from "./products";

export {
  createLclBooking,
  uploadLclBookingDocument,
  listLclExchangeDocuments,
  fetchLclExchangeDocument,
  submitMaerskVgm,
  getMaerskVgm,
} from "./products";
