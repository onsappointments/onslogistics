import { hapagLloydGet } from "../client.js";

const UNLOCODE_PATTERN = /^[A-Z]{2}[A-Z2-9]{3}$/;
const SERVICE_TYPES = new Set(["CY", "SD", "CFS"]);

function validateDate(value, field) {
  if (value === undefined || value === null || value === "") return;
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    throw new TypeError(`${field} must be a valid YYYY-MM-DD date.`);
  }
}

export async function getPointToPointRoutes(input = {}) {
  const { cursor } = input;

  // DCSA cursor pagination requires the cursor to be sent alone.
  if (cursor) {
    if (Object.keys(input).some((key) => key !== "cursor" && input[key] !== undefined && input[key] !== null && input[key] !== "")) {
      throw new TypeError("cursor must be supplied on its own for the next page.");
    }
    return hapagLloydGet("point-to-point-routes", { cursor });
  }

  const {
    placeOfReceipt,
    placeOfDelivery,
    departureStartDate,
    departureEndDate,
    arrivalStartDate,
    arrivalEndDate,
    maxTranshipment,
    receiptTypeAtOrigin,
    deliveryTypeAtDestination,
    limit,
  } = input;

  for (const [field, value] of [["placeOfReceipt", placeOfReceipt], ["placeOfDelivery", placeOfDelivery]]) {
    if (typeof value !== "string" || !UNLOCODE_PATTERN.test(value)) {
      throw new TypeError(`${field} must be a valid 5-character UN/LOCODE.`);
    }
  }

  for (const [field, value] of Object.entries({
    departureStartDate, departureEndDate, arrivalStartDate, arrivalEndDate,
  })) validateDate(value, field);

  if (departureStartDate && departureEndDate && departureStartDate > departureEndDate) {
    throw new TypeError("departureStartDate cannot be after departureEndDate.");
  }
  if (arrivalStartDate && arrivalEndDate && arrivalStartDate > arrivalEndDate) {
    throw new TypeError("arrivalStartDate cannot be after arrivalEndDate.");
  }
  if (maxTranshipment !== undefined && (!Number.isInteger(Number(maxTranshipment)) || Number(maxTranshipment) < 0)) {
    throw new TypeError("maxTranshipment must be a non-negative integer.");
  }
  if (limit !== undefined && (!Number.isInteger(Number(limit)) || Number(limit) < 1)) {
    throw new TypeError("limit must be a positive integer.");
  }
  for (const [field, value] of [["receiptTypeAtOrigin", receiptTypeAtOrigin], ["deliveryTypeAtDestination", deliveryTypeAtDestination]]) {
    if (value && !SERVICE_TYPES.has(value)) throw new TypeError(`${field} must be CY, SD, or CFS.`);
  }

  return hapagLloydGet("point-to-point-routes", {
    placeOfReceipt,
    placeOfDelivery,
    departureStartDate,
    departureEndDate,
    arrivalStartDate,
    arrivalEndDate,
    maxTranshipment,
    receiptTypeAtOrigin,
    deliveryTypeAtDestination,
    limit,
  });
}
