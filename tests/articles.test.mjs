import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { authorized, COLLECTION, MIGRATIONS, MARKER, prepareLegacy, migrateLegacy, verifyLegacy, requireMigration, validateArticle, publishArticle, payloadHash } from "../lib/articles/core.mjs";

const code = await readFile(new URL("../lib/data.js", import.meta.url), "utf8");
const { articles } = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
const snapshot = prepareLegacy(articles);
const copy = value => structuredClone(value);
function memoryDB() {
  const collections = new Map();
  const matches = (row, filter) => Object.entries(filter).every(([k,v]) => v && typeof v === "object" && "$in" in v ? v.$in.includes(row[k]) : row[k] === v);
  return {
    collection(name) {
      if (!collections.has(name)) collections.set(name, new Map());
      const map = collections.get(name);
      return {
        map,
        find(filter) {
          const rows = [...map.values()].filter(row => matches(row, filter)).map(copy);
          return { sort(order) { const [field,dir] = Object.entries(order)[0]; rows.sort((a,b) => (a[field] - b[field]) * dir); return this; }, async toArray() { return rows; } };
        },
        async findOne(filter) { const row = [...map.values()].find(r => matches(r, filter)); return row ? copy(row) : null; },
        async createIndex() {},
        async bulkWrite(ops) {
          for (const { updateOne: { filter, update } } of ops) if (!map.has(filter._id)) map.set(filter._id, copy(update.$setOnInsert));
        },
        async updateOne(filter, update) { map.set(filter._id, { ...(map.get(filter._id) || filter), ...copy(update.$set) }); },
        async insertOne(row) {
          if (map.has(row._id)) throw Object.assign(new Error("duplicate"), {code:11000});
          map.set(row._id,copy(row));
        },
      };
    }
  };
}
function newArticle(slug = "test-calendar-guide") {
  return {
    slug, title:"Guide", description:"How to plan a shipment", category:"Logistics", readTime:4,
    keywords:["logistics"], featured:false, directAnswer:"Plan the shipment before booking.",
    intro:["Start with cargo details."],
    sections:[{heading:"Checklist",content:[{type:"p",text:"Obtain relevant documents."},{type:"list",items:["Confirm details"]},{type:"table",headers:["Check","Action"],rows:[["Cargo","Verify dimensions"]]}],steps:[{title:"First step",content:[{type:"p",text:"Review documents"}]}]}],
    keyTakeaways:["Plan early."], faqs:[{question:"What is needed?",answer:"Complete documents."}]
  };
}
test("complete checked-in registry is losslessly serializable with unique slugs", () => {
  assert.equal(articles.length >= 109, true);
  assert.deepEqual(JSON.parse(JSON.stringify(articles)),articles);
  assert.equal(new Set(articles.map(a=>a.slug)).size,articles.length);
  assert.deepEqual(snapshot.records.map(r=>r.payload),articles);
});
test("migrate, verify exact full payloads and order; repeated seed is non-destructive", async () => {
  const db=memoryDB();
  await assert.rejects(requireMigration(db,snapshot),/missing or stale/);
  assert.deepEqual(await migrateLegacy(db,snapshot),{count:articles.length,hash:snapshot.hash});
  await requireMigration(db,snapshot);
  const old=await db.collection(COLLECTION).find({source:"legacy"}).sort({position:1}).toArray();
  assert.deepEqual(old.map(x=>x.payload),articles);
  const newItem=newArticle();
  assert.equal((await publishArticle(db,newItem)).status,201);
  await migrateLegacy(db,snapshot);
  assert.deepEqual((await db.collection(COLLECTION).findOne({slug:newItem.slug})).payload,newItem);
  assert.equal((await verifyLegacy(db,snapshot)).count,articles.length);
});
test("reject stale snapshots, changed records and conflicting slugs without overwrites", async () => {
  const db=memoryDB();
  await migrateLegacy(db,snapshot);
  const old=articles[0];
  assert.equal((await publishArticle(db,newArticle(old.slug))).status,409);
  const changed=copy(articles); changed[0].title="Different";
  const before=db.collection(COLLECTION).map.get("article:"+old.slug);
  await assert.rejects(migrateLegacy(db,prepareLegacy(changed)),/parity mismatch/);
  assert.deepEqual(db.collection(COLLECTION).map.get("article:"+old.slug),before);
  await assert.rejects(requireMigration(db,prepareLegacy(changed)),/missing or stale/);
  db.collection(COLLECTION).map.get("article:"+old.slug).payload.title="Tampered";
  await assert.rejects(verifyLegacy(db,snapshot),/parity mismatch/);
});
test("idempotency, racing requests, validation and authorization", async () => {
  const db=memoryDB();
  const item=newArticle();
  const race=await Promise.all([publishArticle(db,item),publishArticle(db,item)]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,201]);
  assert.equal((await publishArticle(db,{...item,title:"Changed"})).status,409);
  assert.throws(()=>validateArticle({...item,slug:"faq"}),/reserved/);
  assert.throws(()=>validateArticle({...item,slug:"../other"}),/Invalid/);
  assert.throws(()=>validateArticle({...item,sections:[{heading:"x",content:[{type:"html",text:"<script>"}]}]}),/unsupported/);
  assert.throws(()=>validateArticle({...item,sections:[{heading:"x",content:[{type:"table",headers:["one"],rows:[["one","two"]]}]}]}),/width/);
  assert.throws(()=>validateArticle({...item,href:"https://example.org"}),/canonical/);
  const secret="a".repeat(64);
  assert.equal(authorized("Bearer "+secret,secret),true);
  assert.equal(authorized("Bearer "+"b".repeat(64),secret),false);
  assert.equal(authorized("Bearer a","a"),false);
  assert.equal(authorized(null,secret),false);
});
