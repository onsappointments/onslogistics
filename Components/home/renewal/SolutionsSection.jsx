import Image from "next/image";
import Link from "next/link";
import { servicesData } from "@/lib/servicesData";
import { solutionCards } from "./content";
import styles from "./home.module.css";

export default function SolutionsSection() {
  return (
    <section id="solutions" className={styles.section} aria-labelledby="solutions-heading">
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>Our services</p>
            <h2 id="solutions-heading">Connected logistics solutions</h2>
            <p className={styles.sectionDescription}>
              Choose the right service for each stage of your supply chain.
            </p>
          </div>
          <Link className={styles.outlineButton} href="/services">View all services</Link>
        </div>
        <div className={styles.solutionGrid}>
          {solutionCards.map(({ slug, title, description }) => {
            const service = servicesData[slug];
            return (
              <article className={styles.solutionCard} key={slug}>
                <Link className={styles.solutionLink} href={`/services/${slug}`}>
                  <div className={styles.solutionPhoto}>
                    <Image
                      src={service.heroImage}
                      alt=""
                      fill
                      sizes="(max-width: 599px) 100vw, (max-width: 1023px) 50vw, 33vw"
                      className={styles.coverImage}
                    />
                  </div>
                  <div className={styles.solutionBody}>
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <span className={styles.textLink}>Explore service</span>
                  </div>
                </Link>
              </article>
            );
          })}
          <article className={styles.industryCard}>
            <div className={styles.industryCopy}>
              <p className={styles.heroEyebrow}>Industry solutions</p>
              <h3>Logistics for your sector</h3>
              <p>Explore tailored solutions for manufacturers, traders and other businesses.</p>
              <Link className={styles.outlineLight} href="/industries">Industries we serve</Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
