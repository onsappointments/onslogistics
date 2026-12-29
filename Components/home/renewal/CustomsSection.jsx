import Image from "next/image";
import Link from "next/link";
import styles from "./home.module.css";
import features from "./feature-sections.module.css";

const clearanceServices = ["Import clearance", "Export clearance", "ICEGATE support"];

export default function CustomsSection() {
  return (
    <section
      id="customs"
      className={features.customsFeature}
      aria-labelledby="customs-heading"
    >
      <div className={features.customsCopy}>
        <div className={features.customsContent}>
          <p className={styles.heroEyebrow}>Licensed customs broker</p>
          <h2 id="customs-heading" className={features.featureHeading}>
            Customs clearance. With confidence.
          </h2>
          <p className={features.customsDescription}>
            Get professional import and export clearance support, documentation,
            Bill of Entry, Shipping Bill and coordination with customs processes.
            Team ONS helps you prepare your shipments for compliance.{" "}
            <Link
              href="/resources/customs-clearance-process-delhi"
              className={styles.lightLink}
            >
              Read about customs clearance in Delhi.
            </Link>
          </p>
          <div className={styles.buttonRow}>
            <Link href="/services/customs-clearance" className={styles.yellowButton}>
              Discover customs clearance
            </Link>
            <Link href="/book-appointment" className={styles.outlineLight}>
              Book a consultation
            </Link>
          </div>
          <ul className={features.clearanceServices} aria-label="Customs clearance support">
            {clearanceServices.map((service) => <li key={service}>{service}</li>)}
          </ul>
        </div>
      </div>
      <div className={features.customsImage}>
        <Image
          src="/home-renewal/customs.webp"
          alt="Illustrative customs documentation review in a logistics warehouse"
          fill
          sizes="(max-width: 767px) 100vw, 48vw"
          className={styles.coverImage}
        />
      </div>
    </section>
  );
}
