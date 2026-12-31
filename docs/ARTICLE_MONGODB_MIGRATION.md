# Article storage migration and publishing API (review first)

## Scope
- No deletion or rewrite of the existing `lib/data.js`, no changes to article slugs, content, SEO fields, comments, FAQs, existing links, or article layout.
- Main's current verified registry is 109 articles / 109 unique slugs. The original file is retained byte-for-byte, as the migration snapshot and emergency fallback.
- PR #235 (30 additional EXIM Academy guides) is independent and still open at implementation time. If it is approved for merge, merge it/rebase this branch BEFORE the preview and production seed. The script always reads the actual checked-out registry. If the source grows by appending new articles, an explicit re-run safely inserts only missing records and updates the verified manifest. It refuses changes or reordering of records already seeded. Resolve any such difference intentionally; never overwrite migrated articles or manually alter the marker.
- New records use the current renderer-compatible format. A separate MongoDB collection, `ons_articles`, stores one document per slug with an untouched nested `payload`, its content hash, source, and migration order (or new publication time). `ons_article_migrations` stores the verified snapshot count and checksum. Existing collections and resource comments are untouched.
- Database payloads are returned without persistence metadata. Existing records retain relative order; API-created articles appear newest-first ahead of legacy records. Featured articles, article detail, metadata, search, government schemes, related items, and sitemap all use the server-side repository. The old client Hero can retrieve public featured summaries using GET /api/articles.
- No automatic writing at build/startup, no deletion endpoint, no background jobs, no new social/newsletter automation, and no production deployment in this PR.

## Preview and production rollout (separate environments)
1. Review PR and confirm whether #235 is included in the final checkout. Back up the target database and use an isolated preview database first; do not point preview at production.
2. From the exact final checkout, run `npm ci` then `node --test tests/articles.test.mjs`. The unit tests use an in-memory fake DB and verify the complete registry, exact payload round trip, preservation, idempotency, and rejection of conflicting slugs. Run `npm run build`.
3. `node scripts/migrate-articles.mjs` (dry run, no DB) prints the count and canonical SHA-256. The original source currently has 109 entries. With #235 appended, expect 139 if all 30 are merged and distinct.
4. Set the existing `MONGODB_URI` securely in the operator's environment or .env.local. Never commit or paste it into a chat. Supply the exact expected database name; the script refuses a mismatch. Apply then verify:
   ```sh
   node scripts/migrate-articles.mjs --apply --database=YOUR_PREVIEW_DB
   node scripts/migrate-articles.mjs --verify --database=YOUR_PREVIEW_DB
   ```
   The apply preflights all existing records, inserts missing records with $setOnInsert, verifies every stored payload and position against source hashes, then writes the marker. It does not overwrite, remove, or silently skip divergent content. A partially completed import is safe to resume. Run during a controlled rollout; do not edit the source during import.
5. Configure Vercel **preview only**, with secrets scoped to that environment:
   - `ARTICLES_READ_SOURCE=mongodb` (default unset/legacy means existing file reads)
   - `ARTICLES_PUBLISH_ENABLED=false` initially
   - `ARTICLES_PUBLISH_TOKEN` (random 32+ characters, server-only, generate locally with `openssl rand -hex 32`, never NEXT_PUBLIC)
   - Existing preview `MONGODB_URI` (isolated database)
6. Deploy preview. Compare all 109 (or final merged count) legacy slugs against the migration report, sitemap and resource list. Inspect sample article headings, tables, FAQ structured data, comments, featured cards, search, government schemes and related guides. Verify a non-existent slug returns HTTP 404; verify Mongo errors are detected. Enable `ARTICLES_PUBLISH_ENABLED=true` in preview, redeploy, then test API using the contract below; verify a new guide immediately appears at its public route, in resource search, related results and sitemap, without any PR. Exercise unauthorized, malformed, duplicate and idempotent requests. Preview test articles must never be copied into production.
7. After owner approval, repeat DB backup, apply and verify against the exact production checkout and production DB. Only enable Mongo read mode after verification, and only enable publishing after public route smoke tests. Use a distinct production publishing token with least-privileged application access; never expose tokens or database credentials to browsers. Store only the scoped publishing token in the calling agent's secure secret manager. Rate-limit /api/articles POST at the deployment edge as appropriate. Monitor logs, 503s and duplicate conflicts. New content still needs ONS regulatory verification before POST; an API token authenticates the publisher, not factual correctness.

## Publishing contract

`POST /api/articles` (create only; bearer token, JSON, maximum 256 KiB, HTTPS). Example payload with existing content architecture:

```json
{
  "slug": "shipment-planning-checklist-example",
  "title": "Shipment planning checklist",
  "description": "Practical checks before requesting a freight quotation.",
  "keywords": ["freight quotation", "shipment planning"],
  "category": "Logistics",
  "readTime": 4,
  "featured": false,
  "intro": ["Confirm the cargo and route before booking."],
  "directAnswer": "Prepare cargo dimensions, weight, route and ready date.",
  "sections": [
    {
      "heading": "Cargo details",
      "content": [
        {"type": "p", "text": "Confirm the dimensions and weight."},
        {"type": "list", "items": ["Origin", "Destination", "Ready date"]},
        {"type": "table", "headers": ["Detail", "Action"], "rows": [["Weight", "Confirm gross weight"]]}
      ],
      "steps": [
        {"title": "Request a quotation", "content": [{"type": "p", "text": "Share the agreed cargo details with Team ONS."}]}
      ]
    }
  ],
  "faqs": [{"question": "What should I share?", "answer": "Cargo, origin, destination and ready date."}],
  "keyTakeaways": ["Check cargo details before booking."]
}
```

Optional compatible fields: tags, relatedTopics, conclusion, industry, excerpt, metaTitle, lastUpdated, canonical href. New content accepts blocks p/list/table in sections and p/list in steps, which the existing renderer displays. Legacy records intentionally bypass new-write shape validation to preserve every existing field unchanged. Links are plain text processed by the existing renderer. The article and both JSON-LD scripts are escaped safely; no raw HTML renderer is introduced.

Example call against preview, after saving payload to article.json:
```sh
curl --fail-with-body -X POST "https://YOUR-PREVIEW-HOST/api/articles" \
  -H "Authorization: Bearer ${ARTICLES_PUBLISH_TOKEN}" \
  -H "Content-Type: application/json" --data-binary @article.json
```

Responses:
- 201: created, e.g. `{"success":true,"slug":"shipment-planning-checklist-example","path":"/resources/shipment-planning-checklist-example","idempotentReplay":false}`
- 200: exact same API article already exists; safe retry.
- 400: malformed or invalid article; 401: unauthorized; 413: too large; 415: wrong content type.
- 409: slug belongs to an existing legacy entry or to different API content. No overwrite, even on retry.
- 503: publishing disabled, database unavailable or migration incomplete. Stop/retry only with backoff; investigate before going live.
- GET returns public featured summaries only. No write credentials, private metadata or DB info.

The endpoint is create-only by design. Future editorial corrections or unpublishing need a separately approved authenticated revision endpoint or controlled DB administrator operation. Existing article content cannot be silently replaced via POST.

## Rollback
- First disable `ARTICLES_PUBLISH_ENABLED` (redeploy). Keep Mongo read mode if possible.
- If necessary switch `ARTICLES_READ_SOURCE=legacy` and redeploy: all original pages return from the unchanged registry, but new API-only articles temporarily disappear from public pages. No MongoDB records are deleted. Export/retain all new records before rollback, and re-enable Mongo after addressing the incident.
- Never delete the existing registry or database collections. A DB outage in Mongo mode gives an error rather than hiding the outage by silently dropping newly published articles.

## Verification limits
The full original file is verified against the repository blob hash; tests execute against a memory DB, not Atlas. A real preview MongoDB migration, Next.js build, and end-to-end deployment tests are still required.
