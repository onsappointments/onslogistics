# Hapag-Lloyd Carrier Adapter — API Discovery

## Scope and architecture

This repository work is the independent Hapag-Lloyd carrier adapter. It is not a Hapag-Lloyd-specific booking workbench and it is not an ERP integration.

The adapter will expose carrier capabilities behind a provider-specific boundary. A future ONS Booking System will call multiple carrier adapters through a common interface. Do not build carrier-specific UI or connect these APIs to ONS Job/Container models in this phase.

## Supplied official specifications reviewed

| Product/specification | Version | Role in the adapter |
|---|---:|---|
| DCSA Commercial Schedules API — Point-to-Point Routes and Vessel Schedules | 1.0.2 | Pre-booking route search and vessel schedule data |
| Prices API | 2.1.4 | Freight price offers and quotation generation |
| DCSA Operational Vessel Schedules | 3.0.7 | Separate operational vessel rotation/schedule endpoint |
| DCSA Track & Trace | 2.3.3 | Shipment, transport and equipment event retrieval |
| Live Position Subscription Management | 1.1.1 | Subscription management for push-based container location events |
| Smart PTI API for Suppliers | 1.0.2 | Reefer inspection instructions for eligible depots/M&R providers; not a core booking-search capability |
| Transportation Status | 1.1.8 | Supplier-facing reporting of actual inland container arrivals; not a customer shipment-search API |

Mock YAML files were also supplied for Smart PTI and Transportation Status. Mock hosts are for testing only and must not be confused with production hosts.

## Authentication and environments

The reviewed specifications use two API-key headers:
- `X-IBM-Client-Id`
- `X-IBM-Client-Secret`

No OAuth token exchange is described in these specifications. Credentials must remain server-side and must never be committed or logged.

### Commercial Schedules v1.0.2

Production server:
`https://api.hlag.com/hlag/external/v1`

Mock server:
`https://mock.api-portal.hlag.com/v1`

Operations:
- `GET /point-to-point-routes`
  - Required: `placeOfReceipt`, `placeOfDelivery` (UN/LOCODEs).
  - Optional: departure/arrival date windows, `maxTranshipment`, origin/destination service type (CY/SD/CFS), `limit`, `cursor`.
- `GET /vessel-schedules`
  - Optional filters include vessel IMO/name, carrier service code, universal service reference, carrier voyage/universal voyage reference, UN/LOCODE, facility SMDG code, vessel operator carrier code, start/end dates, `limit`, and `cursor`.

The point-to-point and vessel schedule operations can be implemented independently. The route response represents end-to-end routing options; the vessel schedule endpoint returns service schedules/vessel rotations.

Published Commercial Schedules subscription limits:
- Tryout: 50 calls/hour, 1 call/second.
- Basic: 1,500 calls/hour, 90 calls/minute, 4 calls/second.
Tryout is described as immediately approved; Basic requires manual review.

### Prices API v2.1.4

Production server:
`https://api.hlag.com/hlag/external/v2/quotation-booking-engine/external`

Mock server:
`https://mock.api-portal.hlag.com/v2/quotation-booking-engine/external`

Operations:
- `POST /prices`: submit an `OfferRequest` to retrieve offers.
- `POST /quotations`: create a quotation from a previously returned offer.

The price request requires, among other fields, place of receipt/delivery, requested equipment, commodity, origin/destination service types, earliest departure date, product identifiers and customer identifier. Optional fields include port of loading/discharge, transport modes and latest arrival date.

The offer response can include:
- place/port locations and their date-times;
- transit time;
- cut-off, documentation-closure and VGM deadlines;
- offer validity and potential quotation validity/expiry;
- ocean/intermodal legs;
- equipment, rates, value-added services and terms/conditions.

Important access limitation: the specification says the Prices API is in a pilot phase and subscription is limited to selected customers, subject to account-manager eligibility and manual validation. Published limits are:
- Tryout: 40/day, 10/minute, 1/second.
- Low Usage: 800/day, 20/minute, 1/second.
- Basic: 3,500/day, 20/minute, 1/second.
- Advanced: 7,000/day, 50/minute, 2/second.
- Premium: 14,000/day, 85/minute, 2/second.

**Booking submission is explicitly not available through this Prices API.** It can create quotations; subsequent booking is directed to Hapag-Lloyd's website booking solution. Do not implement or advertise direct booking through this API.

### Operational Vessel Schedules v3.0.7

Production server:
`https://api.hlag.com/hlag/external/v3/schedule-dcsa-ovs`

Mock server:
`https://mock.api-portal.hlag.com/v3/schedule-dcsa-ovs`

Operation:
- `GET /v3/service-schedules`
- Filters include service name/code, universal service reference, vessel IMO/name, carrier voyage/universal voyage reference, UN/LOCODE, facility SMDG code, and start/end dates.

This is a distinct DCSA Operational Vessel Schedules product/specification. Keep it separate from Commercial Schedules v1.0.2; do not assume it is interchangeable with point-to-point route search.

### Track & Trace v2.3.3

Production server:
`https://api.hlag.com/hlag/external/v2/events`

Mock server:
`https://mock.api-portal.hlag.com/v2/events`

Operation:
- `GET /` with a carrier booking reference, equipment reference or transport document reference, and optional event filters.

The specification marks this API as BETA and recommends it primarily for testing. Published limits:
- Tryout: 100 calls/day, 1 call/minute.
- Default: 6,000 calls/day, 10 calls/minute.
- Premium: 100,000 calls/day, 150 calls/minute.

The specification says event push notifications are not yet offered. The adapter should therefore support controlled polling only if access is approved, with rate-limit-aware scheduling. Preserve original DCSA event codes and payloads. Do not map events to ONS ERP statuses in this phase.

### Live Position Subscription Management v1.1.1

Production server:
`https://api.hlag.com/hlag/external/iot`

Mock server:
`https://mock.api-portal.hlag.com/iot`

The API is a push-based IoT event subscription product. Its documentation describes end-to-end container position coverage, with different update frequencies for pre-/on-carriage and ocean legs. It is a separate, potentially chargeable value-added service and requires product/subscription eligibility. Treat it as a later adapter capability after the core schedule and price functionality.

### Supplier-specific products

- Smart PTI is intended for subscribed depots and M&R service providers to retrieve reefer inspection instructions and remote monitoring device health. It is not a general freight-forwarder booking search API.
- Transportation Status is intended for suppliers/inland carriers to report actual arrivals against Hapag-Lloyd work orders. It is a POST operation and should not be part of the initial read-only booking-search adapter.

## Recommended Hapag-Lloyd adapter build order

1. Commercial Schedules point-to-point route search.
2. Commercial Schedules vessel schedules.
3. Prices API offer retrieval, conditional on receiving pilot access.
4. Quotation creation, conditional on the same access and a deliberate user/admin action.
5. Track & Trace as a separate read-only capability after subscription and beta limitations are accepted.
6. Live Position later, subject to commercial/product approval.

Start with the mock endpoints and schema-level validation. Do not call production until Hapag-Lloyd credentials, product subscriptions and explicit test permission are available. Do not issue mutation requests as part of smoke testing.

## Adapter design requirements

- Keep Hapag-specific request/response schemas inside the Hapag adapter.
- Return a documented, provider-specific result from each adapter operation; the future ONS booking orchestrator will own cross-carrier normalization.
- Do not prematurely force route schedules and price offers into one shape: correlate them only where the carrier response provides reliable matching identifiers/fields.
- Preserve raw carrier responses for diagnostics while redacting secrets and personal/customer identifiers from logs.
- Validate UN/LOCODEs, date ranges, equipment codes, service types and required customer/product identifiers before outbound calls.
- Implement timeout handling, safe retries for idempotent GETs, rate-limit handling, pagination where documented, and structured upstream errors.
- Do not automatically retry POST price or quotation requests unless the API's idempotency behavior is confirmed.
- Do not connect to ERP Jobs, Containers, notifications or customer-facing workflows in this phase.
- Do not create a Hapag-specific UI/workbench. The adapter should be testable through automated tests and controlled developer/admin-only server-side diagnostics if needed.

## Outstanding access checks

1. Confirm that ONS can subscribe to Commercial Schedules Tryout and obtain application credentials.
2. Confirm whether ONS is eligible for the Prices API pilot.
3. Confirm Track & Trace subscription and current beta access.
4. Confirm any commercial terms/costs for Live Position before implementation.
5. Confirm mock endpoint behavior and sample payloads from portal docs before relying on it for integration tests.

## Current verification

- Supplied YAML files have been parsed and endpoint/security/environment metadata inspected.
- No Hapag-Lloyd live API request has been made.
- No credentials have been configured.
- No booking or other production mutation has been attempted.

## Phase 1 adapter implementation (initial)

The first provider-specific adapter implementation now exists under `lib/integrations/hapag-lloyd/`.

Implemented operations:
- `getPointToPointRoutes(input)` — validates required UN/LOCODEs, date ranges, service types, transhipment count and page size before issuing a GET.
- `getVesselSchedules(input)` — validates that at least one supported vessel/service/location filter is present, validates IMO/UN/LOCODE/date/page-size inputs, and supports cursor-only subsequent-page requests.
- Shared server-side GET client — selects mock or production host from configuration, sends the documented `X-IBM-Client-Id` and `X-IBM-Client-Secret` headers, applies a request timeout, parses JSON, exposes pagination/API-version metadata, and returns structured upstream errors.

Environment variables (server-side only):
- `HAPAG_LLOYD_ENV=mock` (default; use `production` only after credentials and access are approved)
- `HAPAG_LLOYD_CLIENT_ID`
- `HAPAG_LLOYD_CLIENT_SECRET`
- `HAPAG_LLOYD_TIMEOUT_MS=15000` (optional)

The adapter does not contain UI, ERP Job/Container persistence, customer notifications, or booking submission. The Prices API is not part of this first implementation. The mock environment still requires valid application credentials unless Hapag-Lloyd explicitly documents otherwise.

Verification at this stage is source-level only. No runtime build, lint, unit test, or mock API call has yet been executed in this environment. These checks must be run from a repository checkout before treating the implementation as validated.
