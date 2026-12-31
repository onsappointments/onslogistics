# Hapag-Lloyd Commercial Schedules Adapter

Server-side adapter for the Hapag-Lloyd DCSA Commercial Schedules API.

## Configuration

Set these variables in the server environment:

```env
HAPAG_LLOYD_ENV=mock
HAPAG_LLOYD_CLIENT_ID=
HAPAG_LLOYD_CLIENT_SECRET=
HAPAG_LLOYD_TIMEOUT_MS=15000
```

Use `mock` for initial development. Set `production` only after ONS has an approved Hapag-Lloyd application and subscription. Never expose these variables to browser code or commit real credentials.

## Usage

```js
import {
  getPointToPointRoutes,
  getVesselSchedules,
} from "@/lib/integrations/hapag-lloyd";

const routes = await getPointToPointRoutes({
  placeOfReceipt: "INNSA",
  placeOfDelivery: "SGSIN",
  departureStartDate: "2027-01-15",
  maxTranshipment: 1,
  limit: 15,
});

const schedules = await getVesselSchedules({
  UNLocationCode: "INNSA",
  startDate: "2027-01-15",
  endDate: "2027-02-15",
  limit: 15,
});
```

The examples show the call shape only; location/date combinations are illustrative, not guaranteed to return results.

Both functions return the upstream JSON under `data` and response metadata under `metadata`. When `metadata.nextPageCursor` is present, request the next page by passing only `{ cursor: metadata.nextPageCursor }` to the same function. The DCSA specification requires cursor-only pagination requests.

## Scope

This adapter currently supports read-only Commercial Schedules operations only:
- Point-to-point routes.
- Vessel schedules.

It does not call the Prices API, create quotations, submit bookings, access ERP Jobs, or send notifications. It contains no UI.

## Errors

Configuration and input validation errors are thrown before the request. Upstream/network failures throw `HapagLloydApiError`, with a safe message, status/code and optional provider correlation reference. Do not log request headers or credentials.
