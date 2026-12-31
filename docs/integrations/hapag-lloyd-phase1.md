# Hapag-Lloyd API Integration — Phase 1 Discovery

## Status

Discovery only. No Hapag-Lloyd API credentials have been configured, no live requests have been made, and no booking, VGM, shipping-instruction, or other mutation operation is implemented.

## Official entry points

- API Developer Portal: https://api-portal.hlag.com/
- Hapag-Lloyd API Portal information: https://www.hapag-lloyd.com/en/services-information/data-solutions/api-portal.html

The public product catalogue currently identifies these products:

| Product | Publicly described capability | Phase 1 consideration |
|---|---|---|
| Offers | Prices and quotations for Quick Quotes and Quick Quotes Spot | Evaluate after commercial access, required customer context, and rate terms are understood. |
| Contract Specifications | Covered routes, container types, and cargo types | Useful reference/eligibility data; verify endpoint and query schema. |
| Commercial Schedule | End-to-end route options in pre-booking phase | Candidate for early read-only integration. |
| Track & Trace | Shipment, equipment, and transport events | Candidate for early read-only integration and ERP milestone mapping. |
| Live Reefer | Detailed live reefer-container monitoring | Later/optional; likely needs reefer-specific entitlement. |
| Live Position | Real-time container position throughout the journey | Later/optional; verify subscription, equipment eligibility and pricing. |

## Initial recommended implementation sequence

1. Obtain and review the official OpenAPI specifications and product-specific guides from the Hapag-Lloyd developer portal.
2. Confirm authentication, token endpoint, scopes, API subscription/approval, sandbox and production hosts, rate limits, pagination, error schema, and webhook/polling behavior.
3. Implement read-only Track & Trace and Commercial Schedule adapters only after the specifications are reviewed.
4. Add an admin-only Hapag-Lloyd Workbench for safe reference, schedule and tracking requests.
5. Map carrier identifiers and tracking events to ONS ERP Jobs/containers using a provider-neutral integration layer.
6. Consider Offers/Contract Specifications after the read-only foundation; implement booking, SI and VGM only if Hapag-Lloyd confirms supported API operations and access.

## Important scope boundary

The public Hapag-Lloyd catalogue describes the six products above, but that alone does not establish that booking submission, shipping instructions, or VGM submission are available as self-service REST APIs. Hapag-Lloyd separately publishes bilateral EDI message types for booking requests/confirmations, VGM, shipping instructions, bills of lading and tracing. Treat EDI as a separate integration channel and do not represent it as a REST API.

Hapag-Lloyd's public EDI overview:
https://www.hapag-lloyd.com/en/services-information/data-solutions/bilateral-edi/message-types.html

## Documents required before implementation

From the authenticated Hapag-Lloyd API Developer Portal, obtain the latest OpenAPI/Swagger JSON or YAML and product-specific guides for:

- Track & Trace
- Commercial Schedule
- Offers
- Contract Specifications
- Live Position (if ONS wants enhanced position/ETA)
- Live Reefer (only if reefer monitoring is in scope)

Also capture the portal's onboarding instructions for application registration, product subscription, credentials, environment selection and any customer/partner identifiers.

Do not commit Consumer Keys, client secrets, access tokens, passwords, or customer-specific credentials to this repository. Configure them later as server-side environment variables.

## ERP integration principles

- Keep provider-specific API payloads separate from ONS Job and Container models.
- Preserve original carrier event codes and payload references for auditability.
- Normalize milestones into ONS event vocabulary only after reviewing the actual Hapag-Lloyd event taxonomy.
- Make event ingestion idempotent; duplicate notifications/poll results must not create duplicate Job events.
- Do not send customer notifications until event mapping, status transitions and retry behavior are verified.
- Keep all carrier requests server-side and restrict Workbench/API routes to authorized administrators.
- Never log credentials, authorization headers, or sensitive query/body values.

## Current verification

- Official Hapag-Lloyd public API catalogue reviewed.
- API Developer Portal is JavaScript-driven and its detailed product specifications are not readable through the public page fetch; authenticated portal exports are required for schema-level implementation.
- No live Hapag-Lloyd API calls have been made.
- No production or mutation requests have been made.
