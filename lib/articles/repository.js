import "server-only";
import { unstable_noStore as noStore } from "next/cache";
import { articles as legacyArticles } from "@/lib/data";
import connectDB from "@/lib/mongodb";
import { COLLECTION, prepareLegacy, requireMigration } from "./core.mjs";

const snapshot = prepareLegacy(legacyArticles);
const summaryFields = ["slug", "title", "description", "keywords", "category", "readTime", "featured", "tags"];
function summary(article) {
  return Object.fromEntries(summaryFields.filter(k => Object.hasOwn(article, k)).map(k => [k, article[k]]));
}
export function usesMongoArticles() {
  return process.env.ARTICLES_READ_SOURCE === "mongodb";
}
export async function getArticlesDB() {
  if (!usesMongoArticles()) throw new Error("MongoDB article mode is disabled");
  const mongoose = await connectDB();
  const db = mongoose.connection.db;
  await requireMigration(db, snapshot);
  return db;
}
/**
 * API records newest-first, then legacy records in their original order.
 * Never hide an enabled database failure behind stale content.
 * @param {{summaries?: boolean, category?: string}} [options]
 */
export async function listArticles({ summaries = false, category } = {}) {
  if (!usesMongoArticles()) {
    const rows = category ? legacyArticles.filter(a => a.category === category) : legacyArticles;
    return summaries ? rows.map(summary) : rows;
  }
  noStore();
  const db = await getArticlesDB();
  const col = db.collection(COLLECTION);
  const filter = category ? { "payload.category": category } : {};
  const projection = summaries
    ? Object.fromEntries(summaryFields.map(key => ["payload." + key, 1]))
    : { payload: 1 };
  const [fresh, old] = await Promise.all([
    col.find({ ...filter, source: "api" }, { projection }).sort({ publishedAt: -1, _id: 1 }).toArray(),
    col.find({ ...filter, source: "legacy" }, { projection }).sort({ position: 1 }).toArray(),
  ]);
  if (!category && old.length !== snapshot.count) throw new Error("Migrated article count changed; investigate database integrity");
  return [...fresh, ...old].map(row => row.payload);
}
export async function findArticle(slug) {
  if (!usesMongoArticles()) return legacyArticles.find(a => a.slug === slug);
  noStore();
  const db = await getArticlesDB();
  const row = await db.collection(COLLECTION).findOne({ slug, source: { $in: ["legacy", "api"] } }, { projection: { payload: 1 } });
  if (!row && legacyArticles.some(a => a.slug === slug)) throw new Error("Migrated legacy article is missing");
  return row?.payload;
}
