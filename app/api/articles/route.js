import { NextResponse } from "next/server";
import { getArticlesDB, usesMongoArticles, listArticles } from "@/lib/articles/repository";
import { authorized, MAX_ARTICLE_BYTES, publishArticle, validateArticle } from "@/lib/articles/core.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (status, body) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function boundedJSON(request) {
  if (!/^application\/json\s*(?:;|$)/i.test(request.headers.get("content-type") || "")) {
    throw Object.assign(new Error("Content-Type must be application/json"), { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > MAX_ARTICLE_BYTES) throw Object.assign(new Error("Article too large"), { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) throw Object.assign(new Error("Missing JSON body"), { status: 400 });
  let bytes = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_ARTICLE_BYTES) {
        await reader.cancel();
        throw Object.assign(new Error("Article too large"), { status: 413 });
      }
      chunks.push(Buffer.from(value));
    }
    const content = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
    return JSON.parse(content);
  } catch (error) {
    if (error.status) throw error;
    throw Object.assign(new Error("Invalid JSON body"), { status: 400 });
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request) {
  if (process.env.ARTICLES_PUBLISH_ENABLED !== "true" || !usesMongoArticles()) return reply(503, { success: false, error: "Article publishing is disabled" });
  if (!authorized(request.headers.get("authorization"), process.env.ARTICLES_PUBLISH_TOKEN)) return reply(401, { success: false, error: "Unauthorized" });
  let article;
  try {
    article = await boundedJSON(request);
    validateArticle(article);
  } catch (error) {
    return reply(error.status || 400, { success: false, error: error.message });
  }
  try {
    const db = await getArticlesDB(); // refuses write unless the deployed source has been migrated and verified
    const result = await publishArticle(db, article);
    if (result.status === 409) return reply(409, { success: false, error: "Slug already exists with different content or belongs to a preserved article" });
    return reply(result.status, { success: true, slug: article.slug, path: "/resources/" + article.slug, idempotentReplay: result.replay });
  } catch (error) {
    console.error("Article publishing failed", error?.code || error?.name || "Error");
    return reply(503, { success: false, error: "Article database unavailable or migration incomplete" });
  }
}

// Public read-only summaries for the legacy Hero; no database metadata or credentials.
export async function GET() {
  try {
    const articles = await listArticles({ summaries: true });
    return reply(200, { success: true, featured: articles.filter(a => a.featured) });
  } catch {
    return reply(503, { success: false, error: "Articles temporarily unavailable" });
  }
}
