import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { prepareLegacy, migrateLegacy, verifyLegacy, requireMigration } from "../lib/articles/core.mjs";

// Import the unchanged JS literal without assuming a package-wide ESM setting.
const legacyURL = new URL("../lib/data.js", import.meta.url);
const code = await readFile(legacyURL, "utf8");
const { articles } = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
if (!isDeepStrictEqual(articles, JSON.parse(JSON.stringify(articles)))) throw new Error("Legacy data is not losslessly JSON serializable");
const snapshot = prepareLegacy(articles);
const args = process.argv.slice(2);
const apply = args.includes("--apply");
const verify = args.includes("--verify");
if (apply && verify) throw new Error("Choose only --apply or --verify");
const expectedDB = args.find(a => a.startsWith("--database="))?.slice("--database=".length);
console.log(JSON.stringify({ mode: apply ? "apply" : verify ? "verify" : "dry-run", articles: snapshot.count, sha256: snapshot.hash }, null, 2));
if (!apply && !verify) process.exit(0);
if (!expectedDB) throw new Error("--database=<exact database name> is required for an explicit target");
const dotenv = (await import("dotenv")).default;
dotenv.config({ path: ".env.local", quiet: true });
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI must be supplied securely");
const mongoose = (await import("mongoose")).default;
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  if (db.databaseName !== expectedDB) throw new Error("Database name mismatch; refusing migration");
  const result = apply ? await migrateLegacy(db, snapshot) : await verifyLegacy(db, snapshot);
  if (verify) await requireMigration(db, snapshot);
  console.log(JSON.stringify({ database: db.databaseName, ...result, verified: true }, null, 2));
} finally {
  await mongoose.disconnect();
}
