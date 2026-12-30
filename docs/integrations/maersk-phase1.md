# Maersk carrier integration — Phase 1 foundation

## Scope

Phase 1 establishes shared, server-only connectivity for both FCL and LCL.
It does not yet submit bookings, amend/cancel bookings, or write shipment events
to ONS ERP records. Those workflows require product-specific mapping, business
validation, and Maersk credentials/scopes to be verified in the stage account.

## Product separation

- **FCL ocean booking:** DCSA Ocean Booking API. Contract bookings use a
  service-contract reference; spot bookings use an existing contract-quotation
  reference. The booking request is asynchronous and must be polled by its
  returned booking reference.
- **FCL tracking:** Ocean Track & Trace Events API and its webhook product.
- **LCL booking:** Separate LCL Booking API. Its booking lifecycle and document
  exchange must not be treated as the FCL DCSA booking workflow.
- **LCL tracking:** Separate LCL Track & Trace API, queried by transport
  document number (such as HBL/MBL/Sea Waybill as accepted by Maersk).
- **Shared supporting data:** locations, vessels, booking offices, commodities,
  shipment deadlines, and commercial schedules where provisioned.

The E-commerce Track & Trace API is not a substitute for ocean container
tracking. Premium Point-to-Point Schedules is a named-account product, not a
general freight-rate quote API. The supplied API catalogue did not identify a
general pre-booking freight rate API.

## Environment

Set these variables in local .env.local and the deployment environment.
Never commit credentials.

```dotenv
MAERSK_ENVIRONMENT=stage
MAERSK_CONSUMER_KEY=
MAERSK_CLIENT_ID=
MAERSK_CLIENT_SECRET=
# Optional override; defaults to the stage/production Maersk identity URL.
MAERSK_TOKEN_URL=
```

OAuth calls require a product-specific scope passed by the server-side caller.
Do not assume one scope enables FCL booking, FCL tracking, LCL booking, and LCL
tracking. API-key-only reference endpoints can use the shared Consumer-Key
without OAuth credentials. LCL Track & Trace uses its own token endpoint
(/oauth2/access_token), unlike the DCSA/Ocean customer-identity endpoint;
the integration client keeps these configurable and separate. Its supplied
OpenAPI security declaration lists no named scopes, so no scope is sent unless
Maersk explicitly provisions one.

## Shared client

Use maerskRequest from lib/maersk only in server-side code:

- auth: "api-key" for Consumer-Key-only APIs.
- auth: "oauth" plus the exact provisioned scope for OAuth APIs.
- apiPath and endpoint must be taken from the corresponding approved OpenAPI
  specification.
- Supply apiVersion only where the product specification requires it.

The client disables fetch caching, never logs credentials, and returns the
HTTP status, parsed response data, and response headers. Errors include status
and response data for server-side handling; API routes should return sanitized
messages to browser clients.

## Security and operational requirements

1. Keep all Maersk credentials server-side; do not expose them through
   NEXT_PUBLIC variables or client components.
2. Add role/permission checks before exposing shipment data or allowing booking
   mutations.
3. Validate all request fields against the relevant Maersk schema before calls.
4. Treat booking and VGM responses as asynchronous where the spec says so;
   confirm final status by polling or receiving a verified webhook.
5. Verify webhook signatures before accepting events. Persist event IDs and
   implement idempotency to avoid duplicate updates.
6. Respect each product's rate limits and use bounded retries only for
   transient failures. Do not blindly retry non-idempotent booking requests.
7. Store Maersk references separately from ONS internal job/booking identifiers.

## Next implementation steps

1. Confirm stage credentials and provisioned OAuth scopes for FCL and LCL.
2. Implement remaining read-only reference data and commercial schedules using
   the exact supplied schemas. Initial adapters now cover locations, vessels,
   booking offices, commodity classifications, and shipment deadlines.
3. Map the initial FCL and LCL tracking adapter responses into a normalized
   internal event model and connect them to Job/container history.
4. Add webhook receivers with signature verification and idempotent persistence.
5. Implement booking workflows only after validating required ONS Job fields,
   booking-office selection, contract/quotation references, and document flows.
6. Add integration tests using mocked Maersk responses, then run the repository
   build and stage smoke tests.
