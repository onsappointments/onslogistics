import Image from "next/image";
import Link from "next/link";
import styles from "./home.module.css";
import features from "./feature-sections.module.css";

export default function MoowrSection() {
  return (
    <section id="moowr" className={features.moowrSection} aria-labelledby="moowr-heading">
      <div className={`${styles.container} ${features.moowrGrid}`}>
        <div className={features.moowrCopy}>
          <p className={styles.eyebrow}>Government schemes &amp; trade compliance</p>
          <h2 id="moowr-heading" className={features.featureHeading}>
            Manufacturing in India?<br />Explore MOOWR.
          </h2>
          <p className={features.moowrDescription}>
            Eligible licensed bonded manufacturing units may defer eligible
            customs duties on imported inputs and machinery. Talk to Team ONS
            about eligibility, licensing and applicable compliance requirements.
          </p>
          <div className={styles.buttonRow}>
            <Link href="/resources/government-schemes" className={styles.primaryButton}>
              Explore government schemes
            </Link>
            <Link href="/book-appointment" className={styles.outlineButton}>
              Discuss MOOWR
            </Link>
          </div>
          <p className={features.complianceNote}>
            Subject to eligibility, customs approval and applicable rules.
            Duty may be payable on domestic clearance.
          </p>
        </div>
        <div className={features.moowrImage}>
          <Image
            src="/home-renewal/factory.webp"
            alt="Illustrative manufacturing facility with industrial equipment"
            fill
            sizes="(max-width: 767px) 100vw, 45vw"
            className={styles.coverImage}
          />
        </div>
      </div>
    </section>
  );
}
