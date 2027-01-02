# ONS Personal Assistant — Phase 1 (review only)

## What is implemented
- Admin-only, private preview workspace at /dashboard/admin/ai. The sidebar launcher appears when the authenticated preview endpoint is available.
- Individual per-admin preferences, duplicate-safe tasks and reminder calculation. Task completion, reopening and one-hour snooze use optimistic version checks. No real inbox access, background processing or scheduled delivery.
- Gemini Developer API REST gateway, exclusively with fixed, server-owned synthetic prompts, strict structured validation, fixed endpoint/model allowlist, deadline, local shared quota reservation, per-admin minute cap, no retries or fallback to paid providers. No new npm dependencies.
- Four fictional email examples, controlled classification to generate tasks, three fixed chat questions, draft replies and comparison of a fictional document against a fictional job record. A disagreement with known fixture ground truth is held for review. This is a benchmark scaffold, not production document OCR or real job matching.
- In the existing Outlook preview, claim the built-in "Test freight quotation enquiry" and click Suggest demo reply, then Insert into empty draft. Server rechecks mailbox read/send grant, exact immutable fixture identity/content and current ownership before and after generation. No arbitrary email bodies or existing drafts go to Gemini. Existing send confirmation and simulation remain unchanged.
- No new Graph permissions, cron entries, live mail access, job or quote updates, billing changes, or external sends. No raw prompts, customer content or provider response logged.

## Preview configuration
The feature is hard-blocked unless VERCEL_ENV=preview, AI_ASSISTANT_ENABLED=true and AI_PROVIDER=gemini. The synthetic preview endpoint cannot run in production. Use an isolated test database (the existing preview database can be used if it contains synthetic data only).
- AI_ASSISTANT_DB_NAME=<exact isolated DB name containing test or preview>; falls back to existing SOCIAL_CRM_DB_NAME. MONGODB_URI must explicitly select the same database in its path, and the connected DB name must match. No default implicit db.
- AI_DATA_MODE=synthetic (also default if omitted).
- AI_AUTO_SEND_EMAILS=false, AI_AUTO_UPDATE_JOBS=false, AI_LIVE_EMAIL_ENABLED=false, AI_BACKGROUND_ENABLED=false, AI_BILLING_ALLOWED=false. True or invalid values disable pilot. These flags are not promises that an external account is unbilled.
- GEMINI_API_KEY=<secret> server-side in the intended environment, not NEXT_PUBLIC_*, never GitHub or browser.
- AI_GEMINI_FREE_TIER_CONFIRMED=true only after personally verifying that the dedicated Google AI Studio project is on the free tier with billing disabled. Key alone is NOT sufficient. Google disallows confidential, personal, or sensitive inputs to unpaid services.
- AI_GEMINI_MODEL_FAST=<verified free model ID>, AI_GEMINI_MODEL_REASONING=<verified free model ID> (defaults to FAST). Initial allowlist: gemini-2.5-flash, gemini-2.5-flash-lite, gemini-3.1-flash-lite, gemini-3.5-flash-lite, gemini-3.5-flash, gemini-3.7-flash. Confirm actual free availability and API compatibility in AI Studio; no assumption that all IDs are available/free. Unsupported/unavailable models pause cloud mode; no automatic model switching. The implementation deliberately uses the documented generateContent REST surface.
- AI_GEMINI_RPM, AI_GEMINI_TPM, AI_GEMINI_RPD=<positive integer caps from the project dashboard>. Use the smallest common limit if models differ. App combines both models into one conservative shared bucket and uses up to 40% of configured caps, with at least 1. Request tokens estimated conservatively from serialized UTF-8 bytes plus output budget; no automatic countTokens call. Daily period Pacific time; rolling 60-second cap is shared across admins and workers. Per-admin limit 3 requests/min. Reservation is never refunded on provider rejection/timeouts, avoiding accidental double usage. This is a pilot guard; Google project consumption from other apps, additional model-specific limits and external billing are not controlled by ONS. No paid fallback.
- If key, confirmation, model or caps are missing, UI explicitly uses deterministic demo mode and makes no Gemini call. If configured cloud call fails, display error and make no fallback/retry. Check model and rate-limits in https://aistudio.google.com/rate-limit.
- To try email integration use existing isolated SOCIAL_CRM_ENABLED=true, SOCIAL_CRM_DB_NAME=<same test DB>, OUTLOOK_CRM_ENABLED=true, OUTLOOK_CRM_MOCK=true. Do not connect real Graph, real inbox or production CRM data to this preview.

No secret values should be shared. Preview authentication must use test admin accounts. Do not reuse the preview DB or credentials for production.

## Persistence and security
Native Mongo collections ons_pa_preview_profiles (primary _id is current server-authenticated admin ObjectId string) and ons_pa_preview_quota (one document with atomic optimistic reservation). No writes at build time. Profiles store only enum preference and generated fixture tasks; no originals, no memory from user-entered text. The single daily quota document retains rolling reservations (internal actor ID, estimated tokens/time) and count; super admins see totals only. Identity is reloaded from current User role, never caller-provided ID or stale JWT permissions. Mutations require same-origin and strict request keys. API responses private/no-store. Only exact fixed fixtures are sent to Gemini, not actual employee ID, mailbox content, profile or arbitrary text. No preview-to-production path. This is intentionally limited; source-based revocation, retention, job access policy and worker scheduling need later implementation.

## API
GET /api/admin/ai returns own profile/tasks/due reminders and synthetic examples, capability mode and super-only request quota summary.
POST same route accepts only:
- {"action":"analyze"} — classify the fixed samples, upsert stable tasks while preserving manual decisions
- {"action":"profile","tone":"professional","reminders":true} — persist allowed preferences
- {"action":"task","id":"cutoff","change":"complete","version":0} — complete/snooze/reopen own task with version check
- {"action":"reply","id":"freight"}, {"action":"chat","id":"priorities"}, {"action":"extract"} — generated synthetic review-suggestions
- {"action":"outlook-reply","id":"<existing authorized demo enquiry id>"} — safe draft for exact mocked freight message only
No send/apply/edit/live processing endpoint. No free-text input to Gemini.

## Review checklist
1. Use an authorized test admin to open ONS PA. Confirm badge shows deterministic demo until full verified configuration exists.
2. Analyze sample inbox twice, confirm three tasks (if all fixture classifications agree) with no duplicates, complete one, snooze another, refresh. Sign in as another test admin and verify separate task state/preferences. Test client account and role revocation (403).
3. Generate demo draft and ask a fixed question; extract document; confirm no real job changes and no emails are sent. In mock Outlook, claim the mock enquiry, suggest/insert draft with existing confirmation unchecked. Existing typed draft must not be overwritten.
4. Check Gemini usage in AI Studio only after explicit free project confirmation. Verify real model response schema, 429 and unavailable-model errors. Verify actual Mongo concurrency with two browsers, cross-user requests, DB mismatch, and quota reset. Unit tests use fake provider and in-memory CAS; live Gemini and actual Mongo are not validated by those tests.
5. Confirm existing social inbox, quote flow and rich renderer regression; validate authenticated preview build and responsive UI. Keep the synthetic preview isolated; production local mode is documented below.

## Next increments
1. Actual isolated Mongo race tests + authenticated preview, actual Gemini synthetic benchmark.
2. Source-scoped task analysis on more synthetic messages, duplicate obligations across thread updates, read-only scoped context and verified irrevocably redacted input (requires privacy review). Due reminders while offline require approved scheduler; no Vercel cron change here.
3. Real email access/processing requires separately approved privacy/data processing arrangement and scoped Graph synchronization. Do not send confidential mail to Gemini Free. Add per-admin source grant revocation, minimization, audited retention and deletion.
4. Synthetic PDF/image extraction, actual job authorization audit, explicitly approved job mapping and proposed field review, then only approved low-risk writes using existing edit workflow.
5. Smart inline completion and private memory with approved privacy policy; no automatic external send.

References: https://ai.google.dev/gemini-api/terms ; https://ai.google.dev/gemini-api/docs/rate-limits ; https://ai.google.dev/gemini-api/docs/pricing


## Production local mode (free-tier-safe)
Enable AI_PRODUCTION_LOCAL_ENABLED=true **only in Production**, with the existing enabled Outlook CRM and AI_ASSISTANT_ENABLED=true / AI_PROVIDER=gemini. Keep all five live-provider, auto-send, auto-update, background and billing flags false or absent. No new Graph permissions or database connection settings are required. Disable the production flag and redeploy to roll back.
- GET /api/admin/ai/live checks the current DB-backed admin role and exact readable Outlook mailbox grants. Only open, unassigned or self-assigned imported messages are projected; the latest 100 are ranked locally using subject keywords, attachment presence and age. No bodies are retrieved, no email is duplicated, and no real email data leaves ERP. The suggestions are not confirmed deadlines or durable tasks. Refresh every minute while the dashboard is open; no offline reminders.
- POST /api/admin/ai/live accepts only a fixed generic template category; provider receives only an immutable generic prompt. Existing Outlook composer, jobs, mailbox permissions, and sending workflows remain unchanged. No write except production quota reservation (ons_pa_production_quota). No production memory, document extraction, job autofill or contextual reply yet.
- Budget each environment at 40% of configured verified project/model quotas (minimum one request). Preview and production quota records are separate; other deployments/apps may consume project capacity, and Google enforces its own limits. No billing changes, retries or paid fallback.
- Synthetic tests do not inspect actual mail or call Gemini. Validate authenticated production access using a permitted admin and confirm another admin cannot view ungranted mail. Do not use real messages for provider tests.

## Phase 2 — task-oriented workspace (review branch)
The production local mode now analyzes **saved text inside ERP only**. This does not authorize sending confidential or identifiable information to the free Gemini service.

- Builds evidence-backed actions from recent imported messages and ERP-confirmed sent replies (exact mailbox, thread, admin assignment). It separates document requests, quotations, customs queries, bookings, payments, shipment updates, deadlines and general actions; strips common quoted history, skips common noise and deduplicates repeated action/document requests per conversation.
- Distinguishes action needed, awaiting response, review a possible answer, completed and snoozed. A newer response can suggest review but does not automatically close a task. Repeated actionable evidence reopens the task decision; unrelated messages do not.
- Explicit ISO dates and today/tomorrow can produce a suggested IST deadline; unrecognized/ambiguous timezones are rejected or require review. No confirmed operational deadline or legal conclusion is inferred.
- Per-admin completion, reopening, waiting and one-hour snooze decisions are stored in `ons_pa_work_decisions` (actor ID, hashed task/revision identifiers, state, version, timestamp, follow-up time only). Exact task/source authorization is recomputed on every mutation and versions protect against concurrent updates. No copied email bodies are stored in PA. Decisions survive refresh, but tasks outside the bounded recent source window may disappear until source coverage is expanded. No offline reminder/scheduler.
- Matches explicit job/container references to a single exact job visible under the existing ERP jobs-list scope (ordinary admins only assigned/created jobs; managers/super admins same access as current ERP). An ambiguous reference never selects a job. Suggestions are read-only and must be verified. No attachment OCR, job writes or send actions.
- Contextual reply drafts are local rule-based text using the specific task/document/reference. Only generic, explicitly requested workflow checklists (fixed server-owned topic prompts) may go to Gemini. Existing 40% environment quota allocation, per-admin cap and fail-closed free-tier safeguards remain unchanged. No email body, subject, sender, reference, task ID, job data or attachment is in the Gemini request body. No background model calls or billing change.
- Dashboard reads at most 400 eligible incoming messages, 400 confirmed ERP replies and returns at most 600 task suggestions. It refreshes every 90 seconds while open; native Outlook sent items, older not-imported emails and attachment contents are not covered. The source email can be opened by the admin via existing permission-checked rich renderer only on demand. Local rules are heuristic, not full semantic reasoning; false positives/missed work are possible.
- Preview uses only built-in fictional conversations with the existing isolated `aiActor` guard and separate preview task-decision collection. No real Outlook/Job queries in preview. No new environment variables needed. Test with authorized test admin; production access, Mongo race behavior and real Gemini responses require authenticated smoke tests.
