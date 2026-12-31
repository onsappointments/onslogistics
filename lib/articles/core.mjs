import { createHash, timingSafeEqual } from "node:crypto";

export const COLLECTION = "ons_articles";
export const MIGRATIONS = "ons_article_migrations";
export const MARKER = "legacy-catalog-v1";
export const MAX_ARTICLE_BYTES = 256 * 1024;
const reserved = new Set(["faq", "flashcards", "flowchart", "government-schemes"]);
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function digest(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
// Compare stored BSON objects independently of field ordering without changing stored payloads.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  }
  return value;
}
export const payloadHash = value => digest(canonical(value));
export function prepareLegacy(articles) {
  const seen = new Set();
  const records = articles.map((payload, position) => {
    const slug = payload.slug;
    if (typeof slug !== "string" || seen.has(slug)) throw new Error("Legacy catalog has an invalid or duplicate slug");
    seen.add(slug);
    return { _id: "article:" + slug, slug, source: "legacy", position, payload, hash: payloadHash(payload) };
  });
  return { records, count: records.length, hash: payloadHash(articles) };
}
export function assertLegacyRecord(actual, expected) {
  if (!actual || actual._id !== expected._id || actual.slug !== expected.slug || actual.source !== "legacy" ||
      actual.position !== expected.position || actual.hash !== expected.hash || payloadHash(actual.payload) !== expected.hash) {
    throw new Error("Legacy parity mismatch at " + expected.slug + "; no existing record will be overwritten");
  }
}
export async function verifyLegacy(db, snapshot) {
  const collection = db.collection(COLLECTION);
  const rows = await collection.find({ source: "legacy" }).sort({ position: 1 }).toArray();
  if (rows.length !== snapshot.count) throw new Error("Legacy article count mismatch: " + rows.length + " / " + snapshot.count);
  rows.forEach((row, i) => assertLegacyRecord(row, snapshot.records[i]));
  return { count: rows.length, hash: snapshot.hash };
}
// Explicit operator-only migration. Existing documents (including new articles) are never replaced.
export async function migrateLegacy(db, snapshot) {
  const collection = db.collection(COLLECTION);
  const existing = await collection.find({ source: "legacy" }).toArray();
  const byId = new Map(snapshot.records.map(row => [row._id, row]));
  for (const row of existing) {
    if (!byId.has(row._id)) throw new Error("Legacy archive contains a record absent from this checkout; use the correct source");
    assertLegacyRecord(row, byId.get(row._id));
  }
  // A conflicting API article or partial/manual import must be investigated before any write.
  const collisions = await collection.find({ slug: { $in: snapshot.records.map(row => row.slug) } }).toArray();
  for (const row of collisions) {
    const expected = byId.get(row._id);
    if (!expected) throw new Error("Unexpected record for legacy slug " + row.slug);
    assertLegacyRecord(row, expected);
  }
  await collection.createIndex({ slug: 1 }, { unique: true, name: "unique_article_slug" });
  await collection.createIndex({ source: 1, position: 1 }, { name: "legacy_order" });
  await collection.createIndex({ source: 1, publishedAt: -1 }, { name: "published_order" });
  if (snapshot.records.length) {
    await collection.bulkWrite(snapshot.records.map(record => ({
      updateOne: { filter: { _id: record._id }, update: { $setOnInsert: record }, upsert: true }
    })), { ordered: true });
  }
  const parity = await verifyLegacy(db, snapshot);
  await db.collection(MIGRATIONS).updateOne({ _id: MARKER }, {
    $set: { ...parity, verifiedAt: new Date() }
  }, { upsert: true });
  return parity;
}
export async function requireMigration(db, snapshot) {
  const marker = await db.collection(MIGRATIONS).findOne({ _id: MARKER });
  if (!marker || marker.hash !== snapshot.hash || marker.count !== snapshot.count) {
    throw new Error("Article migration missing or stale: seed and verify the deployed legacy registry first");
  }
}
export function authorized(header, secret) {
  if (typeof secret !== "string" || secret.length < 32 || typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const hash = str => createHash("sha256").update(str).digest();
  return timingSafeEqual(hash(header.slice(7)), hash(secret));
}
function fail(message) { throw new TypeError(message); }
function obj(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) fail(name + " must be an object");
}
function str(value, name, max = 20000) {
  if (typeof value !== "string" || !value.trim() || value.length > max) fail(name + " must be a non-empty string (max " + max + ")");
}
function arr(value, name, max = 100, min = 1) {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(name + " must be an array with " + min + "–" + max + " items");
}
function strings(value, name, max = 100, min = 1) {
  arr(value, name, max, min); value.forEach((v, i) => str(v, name + "[" + i + "]"));
}
function keys(value, allowed, name) {
  obj(value, name);
  for (const k of Object.keys(value)) if (!allowed.includes(k)) fail(name + " contains unsupported field " + k);
}
function validateBlock(block, name, step = false) {
  obj(block, name);
  if (block.type === "p") { keys(block, ["type", "text"], name); str(block.text, name + ".text"); }
  else if (block.type === "list") { keys(block, ["type", "items"], name); strings(block.items, name + ".items"); }
  else if (block.type === "table" && !step) {
    keys(block, ["type", "headers", "rows"], name);
    strings(block.headers, name + ".headers", 20); arr(block.rows, name + ".rows");
    for (const row of block.rows) { strings(row, name + ".row", 20); if (row.length !== block.headers.length) fail(name + " table width mismatch"); }
  } else fail(name + " unsupported renderable block type");
}
export function validateArticle(article) {
  keys(article, ["slug","title","description","keywords","category","readTime","featured","intro","directAnswer","sections","faqs","keyTakeaways","conclusion","relatedTopics","industry","excerpt","metaTitle","tags","lastUpdated","href"], "article");
  str(article.slug, "slug", 160);
  if (!slugPattern.test(article.slug) || reserved.has(article.slug)) fail("Invalid or reserved article slug");
  for (const [field, max] of [["title", 240], ["description", 1500], ["category", 120], ["directAnswer", 10000]]) str(article[field], field, max);
  if (!Number.isInteger(article.readTime) || article.readTime < 1 || article.readTime > 120) fail("readTime must be an integer between 1 and 120");
  if (typeof article.featured !== "boolean") fail("featured must be a boolean");
  strings(article.keywords,"keywords",50); strings(article.intro,"intro",30); strings(article.keyTakeaways,"keyTakeaways",50);
  arr(article.sections, "sections", 60);
  for (const [i, section] of article.sections.entries()) {
    const label = "sections[" + i + "]";
    keys(section, ["heading","content","steps"],label); str(section.heading,label + ".heading",300);
    if (!section.content && !section.steps) fail(label + " requires content or steps");
    if (section.content) { arr(section.content,label + ".content",100); section.content.forEach((b,j) => validateBlock(b,label + ".content[" + j + "]")); }
    if (section.steps) {
      arr(section.steps,label + ".steps",60);
      section.steps.forEach((step,j) => {
        keys(step,["title","content"],label + ".step"); str(step.title,label + ".step.title",300);
        arr(step.content,label + ".step.content",100); step.content.forEach((b,k) => validateBlock(b,label + ".steps[" + j + "].content[" + k + "]",true));
      });
    }
  }
  if (article.faqs !== undefined) {
    arr(article.faqs,"faqs",50,0);
    article.faqs.forEach((f,i) => { keys(f,["question","answer"],"faqs[" + i + "]"); str(f.question,"faq question",500); str(f.answer,"faq answer"); });
  }
  for (const name of ["tags","relatedTopics"]) if (article[name] !== undefined) strings(article[name],name,100,0);
  for (const name of ["conclusion","industry","excerpt","metaTitle","lastUpdated"]) if (article[name] !== undefined) str(article[name],name);
  if (article.href !== undefined && article.href !== "/resources/" + article.slug) fail("href must be the canonical resource path");
  if (Buffer.byteLength(JSON.stringify(article), "utf8") > MAX_ARTICLE_BYTES) fail("Article too large");
  return article;
}
/** Create-only. Identical retry is a success; conflicts can never overwrite legacy or API content. */
export async function publishArticle(db, article) {
  validateArticle(article);
  const collection = db.collection(COLLECTION);
  const id = "article:" + article.slug;
  const hash = payloadHash(article);
  const resultFor = existing => existing?.source === "api" && existing.hash === hash && payloadHash(existing.payload) === hash
    ? { status: 200, replay: true } : { status: 409, replay: false };
  const existing = await collection.findOne({ slug: article.slug });
  if (existing) return resultFor(existing);
  try {
    await collection.insertOne({ _id: id, slug: article.slug, source: "api", payload: article, hash, publishedAt: new Date() });
    return { status: 201, replay: false };
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return resultFor(await collection.findOne({ slug: article.slug }));
  }
}
