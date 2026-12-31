import Image from "next/image";
import Link from "next/link";
import { listArticles } from "@/lib/articles/repository";
import FeaturedArticleToast from "@/Components/home/Featuredarticletoast";
import styles from "./home.module.css";

export default async function HomeHero() {
  const featuredArticles = (await listArticles({ summaries: true })).filter(a => a.featured);
  return (
    <section className={styles.hero} aria-labelledby="home-hero-heading">
      <div className={styles.heroCopy}>
        <div className={styles.heroInner}>
          <p className={styles.heroEyebrow}>International freight forwarding · Customs brokerage</p>
          <h1 id="home-hero-heading">Move goods.<br />Not worries.</h1>
          <p className={styles.heroDescription}>
            From India’s ports to your next global market. Simplify freight
            forwarding, customs clearance and supply chain logistics with
            ONS Logistics.
          </p>
          <div className={styles.buttonRow}>
            <Link href="/request-quote" className={styles.yellowButton}>
              Request a freight quote
            </Link>
            <Link href="/services" className={styles.outlineLight}>
              Explore our services
            </Link>
          </div>
          <ul className={styles.heroModes} aria-label="Transport and customs services">
            <li>Sea</li><li>Air</li><li>Road</li><li>Customs</li>
          </ul>
        </div>
      </div>
      <div className={styles.heroImage}>
        <Image
          src="/about-photo2.jpg"
          alt="Container ship navigating a busy international port"
          fill
          priority
          sizes="(max-width: 767px) 100vw, 55vw"
          className={styles.coverImage}
        />
        <FeaturedArticleToast featuredArticles={featuredArticles} />
      </div>
    </section>
  );
}

