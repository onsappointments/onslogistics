import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// Next resolves extensionless imports; Node's data: URLs cannot resolve relative
// modules. Stage the registry and its known Academy dependency as temporary ESM
// files, leaving both original files and all evaluated article data untouched.
export async function loadLegacyArticles() {
  const source = await readFile(new URL("../lib/data.js", import.meta.url), "utf8");
  const academyImport = /\bfrom\s*(["'])\.\/eximAcademyArticles(?:\.js)?\1/g;
  const scratch = await mkdtemp(join(tmpdir(), "ons-articles-"));
  try {
    const stagedSource = source.replace(academyImport, 'from "./eximAcademyArticles.mjs"');
    if (stagedSource !== source) {
      const academy = await readFile(new URL("../lib/eximAcademyArticles.js", import.meta.url), "utf8");
      await writeFile(join(scratch, "eximAcademyArticles.mjs"), academy, "utf8");
    }
    const stagedPath = join(scratch, "data.mjs");
    await writeFile(stagedPath, stagedSource, "utf8");
    const { articles } = await import(pathToFileURL(stagedPath).href);
    if (!Array.isArray(articles)) throw new Error("Registry does not export an articles array");
    return articles;
  } catch (error) {
    // Do not dump multi-megabyte module source or environment details.
    throw new Error("Unable to load article registry: " + (error.code || error.name || "Error") + ". Check the registry imports and syntax.");
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
