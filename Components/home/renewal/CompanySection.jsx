import Image from "next/image";
import Link from "next/link";
import { companyProfile } from "@/lib/company/companyProfile";
import { officeLocations } from "@/lib/company/officeLocations";
import { certifications, trustMetrics } from "./content";
import styles from "./home.module.css";

export function CompanySection() {
  return (
    <section id="about" className={styles.section} aria-labelledby="about-heading">
      <div className={styles.container}>
        <div className={styles.aboutGrid}>
          <div className={styles.aboutPhoto}>
            <Image
              src="/about-photo.jpg"
              alt="International freight and cargo handling operations"
              fill
              sizes="(max-width: 767px) 100vw, 50vw"
              className={styles.coverImage}
            />
          </div>
          <div className={styles.aboutCopy}>
            <p className={styles.eyebrow}>About ONS Logistics India</p>
            <h2 id="about-heading">India’s gateway to global trade</h2>
            <p>
              Since 2004, we have supported importers, exporters, manufacturers
              and businesses with freight forwarding, customs clearance and
              global logistics solutions.
            </p>
            <p>
              Our worldwide agent network and local expertise help coordinate
              commercial cargo, personal baggage, transfer of residence
              shipments and import-export documentation.
            </p>
            <Link href="/contact" className={styles.primaryButton}>Talk to our experts</Link>
          </div>
        </div>
        <dl className={styles.metrics}>
          {trustMetrics.map(({ value, label }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function TrustSection() {
  return (
    <section className={styles.trustSection} aria-labelledby="trust-heading">
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>Credentials and partnerships</p>
            <h2 id="trust-heading">Trusted &amp; certified</h2>
          </div>
        </div>
        <ul className={styles.certificationGrid}>
          {certifications.map(({ image, text }) => (
            <li key={image} className={styles.certification}>
              <Image src={image} alt="" width={160} height={80} />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ContactSection() {
  return (
    <section className={styles.contactSection} aria-labelledby="contact-heading">
      <div className={styles.container}>
        <div className={styles.contactGrid}>
          <div>
            <p className={styles.heroEyebrow}>Get in touch</p>
            <h2 id="contact-heading">Let’s move your next shipment.</h2>
            <p>Our team is ready to help you plan your next import or export.</p>
            <div className={styles.buttonRow}>
              <Link href="/request-quote" className={styles.yellowButton}>Request a quote</Link>
              <Link href="/contact" className={styles.outlineLight}>Contact Team ONS</Link>
            </div>
            <div className={styles.contactDetails}>
              <a href={companyProfile.tollFree.href}>{companyProfile.tollFree.display}</a>
              <a href={`mailto:${companyProfile.email}`}>{companyProfile.email}</a>
            </div>
          </div>
          <div className={styles.officeGrid}>
            {Object.values(officeLocations).map((office) => (
              <article className={styles.officeCard} key={office.id}>
                <p className={styles.heroEyebrow}>{office.officeType}</p>
                <h3>{office.city}</h3>
                <p>{office.address.streetAddress}, {office.address.postalCode}</p>
                <Link
                  href={office.id === "delhi" ? "/contact#delhi-office" : "/contact"}
                  className={styles.lightLink}
                >
                  {office.id === "delhi" ? "Delhi office contact details" : "Office contact details"}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
