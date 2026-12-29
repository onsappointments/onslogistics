import Link from "next/link";
import { articles } from "@/lib/data";
import { learningLinks, toolLinks } from "./content";
import styles from "./home.module.css";

// Keep article metadata on the server and derive links from the existing source.
const featuredArticles = articles.filter((article) => article.featured);

const delhiArticleSlugs = [
  "top-custom-broker-in-delhi",
  "customs-clearance-process-delhi",
  "trusted-customs-broker-delhi",
  "freight-forwarders-in-delhi",
  "top-logistics-companies-in-delhi",
  "ons-logistics-delhi-office",
];
const delhiArticles = delhiArticleSlugs
  .map((slug) => articles.find((article) => article.slug === slug))
  .filter(Boolean);

export default function KnowledgeSection() {
  return (
    <section id="knowledge" className={styles.knowledgeSection} aria-labelledby="knowledge-heading">
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>EXIM knowledge hub</p>
            <h2 id="knowledge-heading">Trade knowledge, made practical</h2>
            <p className={styles.sectionDescription}>
              Explore guides, interactive resources and tools for international trade.
            </p>
          </div>
          <Link className={styles.outlineButton} href="/resources">Visit the knowledge hub</Link>
        </div>
        <div className={styles.learningGrid}>
          {learningLinks.map(({ href, title, description, icon: Icon }) => (
            <Link className={styles.learningCard} href={href} key={href}>
              <Icon aria-hidden="true" size={27} strokeWidth={1.65} />
              <h3>{title}</h3>
              <p>{description}</p>
            </Link>
          ))}
        </div>
        {featuredArticles.length > 0 && (
          <div className={styles.articleSection}>
            <div className={styles.sectionHeader}>
              <h3>Featured trade guides</h3>
              <Link className={styles.textLink} href="/resources#articles">Browse all articles</Link>
            </div>
            <div className={styles.articleGrid}>
              {featuredArticles.map((article) => (
                <article key={article.slug} className={styles.articleCard}>
                  <div className={styles.articleMeta}>
                    <span>{article.category}</span>
                    {article.readTime && <span>{article.readTime} min read</span>}
                  </div>
                  <h4>
                    <Link href={`/resources/${article.slug}`}>{article.title}</Link>
                  </h4>
                  <p>{article.description}</p>
                  <Link href={`/resources/${article.slug}`} className={styles.textLink}>Read guide</Link>
                </article>
              ))}
            </div>
          </div>
        )}
        {delhiArticles.length > 0 && (
          <section className={styles.articleSection} aria-labelledby="delhi-guides-heading">
            <div className={styles.sectionHeader}>
              <h3 id="delhi-guides-heading">Delhi NCR customs &amp; logistics</h3>
              <div className={styles.buttonRow}>
                <Link href="/request-quote" className={styles.primaryButton}>Request a quote</Link>
                <Link href="/book-appointment" className={styles.outlineButton}>Book an appointment</Link>
              </div>
            </div>
            <div className={styles.articleGrid}>
              {delhiArticles.map((article) => (
                <Link
                  key={article.slug}
                  href={`/resources/${article.slug}`}
                  className={styles.toolLink}
                >
                  {article.title}
                </Link>
              ))}
            </div>
          </section>
        )}
        <div className={styles.toolsSection} id="exim-tools">
          <h3>Tools for your next shipment</h3>
          <div className={styles.toolGrid}>
            {toolLinks.map(({ title, href, icon: Icon }) => (
              <Link key={href} href={href} className={styles.toolLink}>
                <Icon size={22} strokeWidth={1.65} aria-hidden="true" />
                <span>{title}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
