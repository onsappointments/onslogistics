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


## Standalone workbench

The Maersk integration is intentionally isolated from ERP data at this stage.
The admin-only workbench is available at `/maersk-workbench` and its API routes
are under `/api/integrations/maersk`.

Current standalone capabilities:
- Reference lookups: locations, carrier locations, vessels, booking offices,
  commodity classifications, and shipment deadlines.
- FCL DCSA Ocean Track & Trace and LCL Track & Trace queries.
- FCL DCSA Ocean Booking v2 request submission and asynchronous status polling.
- Raw JSON response display in the workbench for integration testing.

The booking POST response is an asynchronous acceptance only. A 202 response
must not be shown as a confirmed booking; poll the returned booking reference
until Maersk reports a confirmed or cancelled state.

All workbench endpoints require an authenticated ONS admin session. They do not
create, update, or read ERP Job, Quote, Shipment, or container records.

### Current implementation status

- Commercial Schedules adapters and workbench UI are implemented, including
  active ports, active vessels, point-to-point routes, port schedules and
  vessel schedules.
- Booking and tracking webhook receivers are implemented with HMAC signature
  verification, CloudEvents envelope validation and idempotent event storage.
- Standalone LCL booking, document exchange and VGM routes are implemented.
- Automated regression tests, a clean production build, lint verification and
  live stage smoke tests remain release gates.
- Live stage verification requires valid credentials, provisioned product
  entitlements and (for webhooks) an approved subscription plus its HMAC secret.

No pre-booking freight rate quote endpoint was identified in the supplied API
catalogue. Booking submission must use an existing contract or spot quotation
reference; it is not a rate calculation operation.


## DCSA Commercial Schedules

The standalone workbench also exposes the DCSA Commercial Schedules product:
- Active ports and active vessels
- Point-to-point route options (requires `placeOfReceipt` and `placeOfDelivery` UN/LOCODEs)
- Port schedules (requires `UNLocationCode` and `date`)
- Vessel schedules (filter by the documented vessel/service/voyage fields)

This product is API-key authenticated with the Consumer-Key. Its published quota is 50 calls per hour per Consumer Key, so avoid rapid manual polling. Point-to-point routes provide estimated transport legs and timings, not a freight rate. The point-to-point endpoint does not paginate; port and vessel schedules support pagination.

The DCSA Commercial Schedules workbench fields and request adapters are aligned to the published query contract:
- Active Ports requires `carrierCodes` (MAEU and/or MAEI) and supports optional ISO two-letter `countryCodes`.
- Active Vessels is a parameterless GET operation; no vessel/service/voyage query fields are sent.
- Vessel Schedules exposes vessel IMO/name, service, voyage, location, facility, operator, date-range and response-scope filters.
- Port and Vessel Schedules accept `limit` (1–10) and `cursor`; the response reads the `Next-Page-Cursor` header and the workbench can request the next page while retaining the current filters.
- Schedule filters are validated server-side before any upstream request. Validation failures return HTTP 400.
- Workbench errors include a bounded, sanitised upstream message and status. Server diagnostics record environment, endpoint path, status, content type, request/correlation ID and duration; query values and credentials are not logged.

The workbench's booking-status panel polls an asynchronous FCL booking using the carrier booking reference. Booking submission is still available through the protected POST endpoint; a JSON editor for the complete DCSA payload is the next UI improvement.


## Webhook inbox (standalone)

Two public HTTPS POST receivers are implemented:
- `/api/webhooks/maersk/booking` — Ocean Booking Status CloudEvents
- `/api/webhooks/maersk/tracking` — Ocean Track & Trace CloudEvents

Both receivers:
- Verify the `Sign` header using HMAC-SHA256 over the exact raw request body before parsing JSON.
- Accept the documented `HmacSHA256 <base64>` and `HMAC-SHA256 <base64>` header spellings.
- Validate the required CloudEvents 1.0 envelope fields.
- Persist events in the standalone `MaerskWebhookEvent` collection, independent of ERP models.
- Deduplicate retries using a unique compound index on product + CloudEvent source + id.
- Return HTTP 204 after successful persistence or a recognised duplicate; invalid signatures return 401 and malformed events return 400.

Configure a distinct secret for each product, or use a shared fallback:
```dotenv
MAERSK_BOOKING_WEBHOOK_SECRET=
MAERSK_TRACKING_WEBHOOK_SECRET=
MAERSK_WEBHOOK_SECRET=
```
Keep these values server-side only. The admin-only inbox endpoint is:
`GET /api/integrations/maersk/webhook-events?limit=50&product=booking-status&status=received`
The product and status filters are optional.

**Important:** Maersk must enable the webhook subscriptions and share/provision the matching HMAC secret. The receiver code alone does not register the webhook with Maersk. The supplied specifications describe retry delivery for up to five days; duplicate-safe persistence is therefore essential. Booking notifications cover booking confirmation/cancellation. Tracking `shipmentEvent` notifications should be appended by a future event processor; `transportEvent` and `equipmentEvent` notifications contain replacement batches per transport document. No ERP mutation or downstream event processing is wired at this stage.


## LCL booking, document exchange and VGM (standalone)

The workbench and admin API now include the following separate workflows. None
reads or writes ONS ERP Job, Quote, Shipment or container records.

### LCL Booking API

- Create booking: `POST /lcl-logistics/booking/v3/external/bookings`
- Upload supporting document: `POST /lcl-logistics/booking/documents`
- List exchange documents:
  `GET /lcl-logistics/booking/documents/exchange/{bookingReference}`
- Fetch booking confirmation:
  `GET /lcl-logistics/booking/documents/exchange/{bookingReference}/BOOKING_CONFIRMATION`

The API uses OAuth plus Consumer-Key and the separate LCL token endpoint
(`MAERSK_LCL_TOKEN_URL`, defaulting to `/oauth2/access_token`). Its OpenAPI
declares no named scope; set `MAERSK_LCL_BOOKING_SCOPE` only if Maersk
explicitly provisions one. API-Version is sent as 1.0.0.

A successful booking response (HTTP 200) means the request was received and
returns a `bookingRequestReferenceId`; it is not proof that the booking was
created in Maersk's backend. The API description says booking confirmation
typically arrives by email in about four business hours. This spec does not
provide a booking-status polling endpoint. The document-exchange API can list
and retrieve documents once available.

Document uploads require Base64 content and metadata. The specification states
a 10 MB maximum and supported PDF, XLS/XLSX, DOC/DOCX, PNG and JPEG/JPG file
formats. External document exchange requires the requestor's customer SCV code
to match the customer code in the JWT scope. Only
`BOOKING_CONFIRMATION` is documented for external document retrieval.

### Verified Gross Mass (VGM)

- Submit: `PUT /vgm/shipments/{shipmentNumber}/containers/{containerNumber}`
- Verify/retrieve: `GET /vgm/shipments/{shipmentNumber}/containers`

VGM uses OAuth plus Consumer-Key. Set `MAERSK_VGM_SCOPE` only when provisioned
by Maersk. A Shipper submission requires `customerCode`; a Terminal submission
requires `terminalCode`. The payload requires `vgmSource`, `vgm`,
`vgmUnit` (KGS/LBS), and `vgmMethod` (CALCULATED/SCALED).

HTTP 202 means the submission passed initial validation and was queued. The
spec says processing typically takes up to 60 seconds; verify the resulting
value through the GET endpoint rather than treating 202 as final success.
Production access is gated on successful Stage tests and Maersk review.

### New environment variables

```dotenv
MAERSK_LCL_BOOKING_SCOPE=
MAERSK_VGM_SCOPE=
```

The admin route `/api/integrations/maersk/lcl-vgm` and workbench expose these
operations for manual testing. Booking JSON and VGM payloads are pasted as
complete JSON objects; no ERP data is populated or persisted by this phase.
