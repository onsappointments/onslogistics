import { listArticles, findArticle } from "@/lib/articles/repository";

/**
 * Government Scheme Article Slugs
 *
 * These determine:
 * - Hero cards
 * - Featured scheme cards
 * - Popular searches
 *
 * The article itself remains the source of truth.
 */

const FEATURED_SCHEME_SLUGS = [
  "what-is-moowr-scheme",
  "authorised-economic-operator-aeo-guide",
  "epcg-scheme-guide",
  "advance-authorization-scheme-guide",
  "rodtep-scheme-guide",
  "duty-drawback-scheme-guide",
];

/**
 * Returns featured Government Scheme articles.
 */
export async function getFeaturedSchemes() {
  const articles = await listArticles();
  return FEATURED_SCHEME_SLUGS.map((slug) =>
    articles.find((article) => article.slug === slug)
  ).filter(Boolean);
}

/**
 * Returns search chips for Hero.
 */
export async function getPopularSearches() {
  return (await getFeaturedSchemes()).map((article) => ({
    label: article.title
      .replace("Guide", "")
      .replace("Scheme", "")
      .trim(),

    href: `/resources/${article.slug}`,
  }));
}

/**
 * Finds a Government Scheme article.
 */
export async function getScheme(slug) {
  return findArticle(slug);
}

/**
 * Returns every Government Scheme article.
 *
 * This can later be expanded using:
 * category === "Government Schemes"
 */
export async function getAllGovernmentSchemes() {
  const articles = await listArticles();
  return articles.filter((article) =>
    FEATURED_SCHEME_SLUGS.includes(article.slug)
  );
}

/**
 * Hero dashboard cards.
 *
 * Small wrapper around article data so UI
 * doesn't need to know article structure.
 */
export async function getHeroCards() {
  return (await getFeaturedSchemes())
    .slice(0, 4)
    .map((article, index) => ({
      id: article.slug,

      title: article.title,

      description: article.description,

      href: `/resources/${article.slug}`,

      badge:
        index === 0
          ? "Popular"
          : index === 1
          ? "Trusted"
          : index === 2
          ? "Capital Goods"
          : "Export",

      badgeColor:
        index === 0
          ? "green"
          : index === 1
          ? "blue"
          : index === 2
          ? "orange"
          : "purple",
    }));
}
