# Shipping carrier integrations

## Phase 1 foundation

This module establishes a shared server-side transport layer for carrier APIs.
The first adapter is Maersk. It is specification-driven: product approval alone
does not provide enough information to safely invent endpoint paths, OAuth
parameters, scopes, required headers, or response shapes.

### Current code

- lib/shipping/CarrierApiError.js: normalized provider error type.
- lib/shipping/CarrierHttpClient.js: fetch transport with query parameters,
  JSON bodies, timeout handling, and normalized HTTP/network errors.
- lib/shipping/maersk/index.js: Maersk client factory and named adapter methods
  for Locations, Commodities, Vessels, Ocean Commercial Schedules, Ocean
  Deadlines, and Ocean Booking Offices.

### Environment and authentication

Set MAERSK_API_BASE_URL in local .env.local and the deployment environment.
Do not commit credentials. Authentication is injected through getHeaders so
the implementation can follow the exact Maersk OAuth contract once its portal
documentation is available.

### Implementation rules

1. Carrier calls must run on the server; never expose client secrets or access
   tokens to browser code.
2. Use endpoint paths, auth grant, scopes, headers, and schemas documented for
   the exact API product. Do not assume all Maersk products share a contract.
3. Normalize provider errors. Log diagnostics server-side, but do not expose
   raw provider payloads to clients.
4. Keep provider payloads separate from ERP shipment/job models until mapping
   rules are agreed.
5. Booking, bill of lading, tracking, VGM, and webhook flows remain out of
   scope until their API access is approved and specifications are reviewed.

## Next required input

Before wiring live endpoints, add the Maersk portal specifications for each
approved API product: authentication, base URL/environment, endpoint paths,
required headers, query/body schemas, and sample responses. Store secrets only
in environment variables or the deployment secret manager.
