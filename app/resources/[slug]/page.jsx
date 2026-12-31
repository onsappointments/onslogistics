import { findArticle, listArticles } from "@/lib/articles/repository";
import { notFound } from "next/navigation";
import {
  getRelatedArticles,
} from "@/lib/utils";

import { generateTOC } from "@/lib/toc";

import HighlightBox from "@/Components/resources/HighlightBox";
import LinkedText from "@/Components/resources/LinkedText";
import RelatedArticles from "@/Components/resources/RelatedArticles";
import TableOfContents from "@/Components/resources/TableOfContents";
import CTASection from "@/Components/resources/CTASection";
import { extractFAQs } from "@/lib/faqExtractor";
import RelatedFAQs from "@/Components/resources/RelatedFAQs";
import ResourceComments from "@/Components/resources/ResourceComments";

// Read the current database on demand, including slugs published after deployment.
const getArticle = findArticle;
export const dynamic = "force-dynamic";

// 🔹 Helper (same as toc)
function slugify(text) {
  // Article headings are data-driven and may be absent in an individual record.
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "");
}
export async function generateMetadata({ params }) {
  const { slug } = await params;

  const article = await getArticle(slug);
  if (!article) {
    return {
      title: "Article Not Found | ONS Logistics",
    };
  }

  const url = `https://onslog.com/resources/${article.slug}`;
  const image = `https://onslog.com/api/og?title=${encodeURIComponent(
    article.title
  )}&category=${encodeURIComponent(article.category)}`;

  return {
    metadataBase: new URL("https://onslog.com"),

    title: `${article.title} | ONS Logistics`,
    description: article.description,
    keywords: article.keywords,

    openGraph: {
      title: article.title,
      description: article.description,
      url,
      siteName: "ONS Logistics",
      type: "article",

      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: article.title,
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
      images: [image],
    },
  };
}

export default async function ArticlePage({ params }) {
  const { slug } = await params;

  const article = await getArticle(slug);

  if (!article) notFound();
  const articles = await listArticles({ summaries: true });

  const related = getRelatedArticles(article, articles);
  const toc = generateTOC(article);
  const faqs = extractFAQs(article);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-4 gap-10">

      {/* MAIN CONTENT */}
      <div className="md:col-span-3">

        {/* HEADER */}
        <div className="mb-8">
          <span className="text-sm bg-blue-100 text-blue-600 px-3 py-1 rounded-full">
            {article.category}
          </span>

          <h1 className="text-3xl md:text-4xl font-bold mt-4 mb-4">
            {article.title}
          </h1>

          <p className="text-gray-600">
            {article.description}
          </p>

          <p className="text-sm text-gray-400 mt-2">
            {article.readTime} min read
          </p>
        </div>

        {/* DIRECT ANSWER */}
        <HighlightBox>
          <LinkedText>{article.directAnswer}</LinkedText>
        </HighlightBox>

        {/* INTRO */}
        <div className="mt-8 space-y-4 text-gray-700">
          {article.intro?.map((p, i) => (
            <p key={i}><LinkedText>{p}</LinkedText></p>
          ))}
        </div>

        {/* SECTIONS */}
        {article.sections.map((section, i) => (
          <div key={i} className="mt-12">

            {/* H2 */}
            <h2
              id={slugify(section.heading) || `section-${i + 1}`}
              className="text-2xl font-semibold scroll-mt-28"
            >
              {section.heading || `Section ${i + 1}`}
            </h2>

            {/* NORMAL CONTENT */}
            {section.content?.map((block, j) => {
              if (block.type === "p") {
                return (
                  <p key={j} className="mt-4 text-gray-700">
                    <LinkedText>{block.text}</LinkedText>
                  </p>
                );
              }

              if (block.type === "list") {
                return (
                  <ul key={j} className="list-disc pl-6 mt-4 space-y-2">
                    {block.items.map((item, idx) => (
                      <li key={idx}><LinkedText>{item}</LinkedText></li>
                    ))}
                  </ul>
                );
              }

              if (block.type === "table") {
                return (
                  <div key={j} className="overflow-x-auto mt-6">
                    <table className="w-full border rounded-xl overflow-hidden">
                      <thead className="bg-gray-100">
                        <tr>
                          {block.headers.map((h, idx) => (
                            <th key={idx} className="p-3 text-left text-sm">
                              <LinkedText>{h}</LinkedText>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.rows.map((row, idx) => (
                          <tr key={idx} className="border-t">
                            {row.map((cell, cidx) => (
                              <td key={cidx} className="p-3 text-sm">
                                <LinkedText>{cell}</LinkedText>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
            })}

            {/* STEPS */}
            {section.steps?.map((step, k) => (
              <div key={k} className="mt-6">

                <h3
                  id={slugify(step.title) || `section-${i + 1}-step-${k + 1}`}
                  className="text-xl font-semibold scroll-mt-28"
                >
                  {step.title || `Step ${k + 1}`}
                </h3>

                {(step.content ?? []).map((block, j) => {
                  if (block.type === "p") {
                    return (
                      <p key={j} className="mt-2 text-gray-700">
                        <LinkedText>{block.text}</LinkedText>
                      </p>
                    );
                  }

                  if (block.type === "list") {
                    return (
                      <ul key={j} className="list-disc pl-6 mt-2">
                        {block.items.map((item, idx) => (
                          <li key={idx}><LinkedText>{item}</LinkedText></li>
                        ))}
                      </ul>
                    );
                  }
                })}
              </div>
            ))}
          </div>
        ))}

        {/* KEY TAKEAWAYS */}
        <div className="bg-green-50 border border-green-200 p-6 rounded-2xl mt-16">
          <h3 className="font-semibold mb-3">
            Key Takeaways
          </h3>

          <ul className="list-disc pl-6 space-y-2">
            {article.keyTakeaways.map((k, i) => (
              <li key={i}><LinkedText>{k}</LinkedText></li>
            ))}
          </ul>
        </div>

        <RelatedFAQs faqs={faqs} />

        <ResourceComments
          articleSlug={article.slug}
          articleTitle={article.title}
        />

        {/* RELATED */}
        <RelatedArticles articles={related} />

        {/* CTA */}
        <CTASection />

        <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description: article.description,
            author: {
              "@type": "Organization",
              name: "ONS Logistics India Pvt Ltd",
            },
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `https://onslog.com/resources/${article.slug}`,
            },
          }).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((faq) => ({
              "@type": "Question",
              name: faq.question,
               acceptedAnswer: {
                "@type": "Answer",
                text: faq.answer,
              },
            })),
          }).replace(/</g, "\\u003c"),
        }}
      />
      </div>

      {/* SIDEBAR */}
      <div className="hidden md:block">
        <div className="sticky top-24 max-h-[calc(100vh-120px)] flex flex-col">

          {/* SCROLLABLE TOC */}
          <div className="overflow-y-auto pr-2">
            <TableOfContents toc={toc} />
          </div>

        </div>
      </div>
      
    </div>
  );
}
