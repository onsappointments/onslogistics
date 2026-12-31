import Link from "next/link";
import { listArticles } from "@/lib/articles/repository";
import { learningLinks, toolLinks } from "./content";
import styles from "./home.module.css";


// Prioritise service, shipment-planning and route-specific intent on the homepage.
// The existing article catalogue remains the source of valid destinations.
const delhiLinkDefinitions = [
  { slug: "top-custom-broker-in-delhi", label: "Customs broker in Delhi" },
  { slug: "freight-forwarders-in-delhi", label: "Freight forwarders in Delhi" },
  { slug: "logistics-for-manufacturers-exporters-delhi-ncr", label: "Logistics for manufacturers & exporters in Delhi NCR" },
  { slug: "air-cargo-igi-airport-delhi", label: "Delhi IGI Airport air cargo" },
  { slug: "icd-tughlakabad-delhi-guide", label: "ICD Tughlakabad customs & container shipping" },
  { slug: "fcl-vs-lcl-shipping-delhi", label: "FCL vs LCL shipping in Delhi" },
  { slug: "air-freight-vs-sea-freight-delhi", label: "Air freight vs sea freight in Delhi" },
  { slug: "delhi-to-mundra-port-shipping", label: "Delhi to Mundra Port shipping" },
  { slug: "delhi-to-nhava-sheva-shipping", label: "Delhi to Nhava Sheva (JNPT) shipping" },
];

export default async function KnowledgeSection() {
  const articles = await listArticles({ summaries: true });
  const featuredArticles = articles.filter(article => article.featured);
  const delhiArticleLinks = delhiLinkDefinitions.filter(({ slug }) => articles.some(article => article.slug === slug));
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
        {delhiArticleLinks.length > 0 && (
          <section id="delhi-guides" className={styles.articleSection} aria-labelledby="delhi-guides-heading">
            <div className={styles.sectionHeader}>
              <div>
                <h3 id="delhi-guides-heading">Delhi NCR customs &amp; logistics</h3>
                <Link href="/resources/ons-logistics-delhi-office" className={styles.textLink}>
                  Delhi office address &amp; contact details
                </Link>
              </div>
              <div className={styles.buttonRow}>
                <Link href="/request-quote" className={styles.primaryButton}>Request a quote</Link>
                <Link href="/book-appointment" className={styles.outlineButton}>Book an appointment</Link>
              </div>
            </div>
            <div className={styles.articleGrid}>
              {delhiArticleLinks.map(({ slug, label }) => (
                <Link key={slug} href={`/resources/${slug}`} className={styles.toolLink}>
                  {label}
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

