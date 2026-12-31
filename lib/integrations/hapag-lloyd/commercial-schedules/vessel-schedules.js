import { hapagLloydGet } from "../client.js";

const UNLOCODE_PATTERN = /^[A-Z]{2}[A-Z2-9]{3}$/;

export async function getVesselSchedules(input = {}) {
  const allowed = [
    "vesselIMONumber",
    "vesselName",
    "carrierServiceCode",
    "universalServiceReference",
    "carrierVoyageNumber",
    "universalVoyageReference",
    "UNLocationCode",
    "facilitySMDGCode",
    "vesselOperatorCarrierCode",
    "startDate",
    "endDate",
    "limit",
    "cursor",
  ];
  const query = Object.fromEntries(allowed
    .filter((key) => input[key] !== undefined && input[key] !== null && input[key] !== "")
    .map((key) => [key, input[key]]));

  if (query.cursor) {
    if (Object.keys(query).length !== 1) {
      throw new TypeError("cursor must be supplied on its own for the next page.");
    }
    return hapagLloydGet("vessel-schedules", { cursor: query.cursor });
  }

  const filterKeys = allowed.filter((key) => !["startDate", "endDate", "limit", "cursor"].includes(key));
  if (!filterKeys.some((key) => query[key])) {
    throw new TypeError("At least one vessel-schedule filter is required.");
  }

  if (query.vesselIMONumber && !/^\d{7,8}$/.test(String(query.vesselIMONumber))) {
    throw new TypeError("vesselIMONumber must contain 7 or 8 digits.");
  }
  if (query.UNLocationCode && !UNLOCODE_PATTERN.test(query.UNLocationCode)) {
    throw new TypeError("UNLocationCode must be a valid 5-character UN/LOCODE.");
  }
  for (const field of ["startDate", "endDate"]) {
    if (query[field] && (!/^\d{4}-\d{2}-\d{2}$/.test(query[field]) || Number.isNaN(Date.parse(`${query[field]}T00:00:00Z`)))) {
      throw new TypeError(`${field} must be a valid YYYY-MM-DD date.`);
    }
  }
  if (query.startDate && query.endDate && query.startDate > query.endDate) {
    throw new TypeError("startDate cannot be after endDate.");
  }
  if ((query.startDate || query.endDate) && !filterKeys.some((key) => query[key])) {
    throw new TypeError("startDate/endDate must be combined with another vessel-schedule filter.");
  }
  if (query.limit && (!Number.isInteger(Number(query.limit)) || Number(query.limit) < 1)) {
    throw new TypeError("limit must be a positive integer.");
  }

  return hapagLloydGet("vessel-schedules", query);
}
