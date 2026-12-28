import Link from "next/link";
import { companyProfile } from "@/lib/company/companyProfile";
import { customerActions } from "./content";
import styles from "./home.module.css";

export default function CustomerCentre() {
  return (
    <section className={styles.customerBand} aria-labelledby="customer-centre-heading">
      <div className={styles.container}>
        <div className={styles.customerPanel}>
          <div className={styles.sectionHeader}>
            <div>
              <p className={styles.eyebrow}>Customer centre</p>
              <h2 id="customer-centre-heading">What would you like to do?</h2>
            </div>
            <a className={styles.textLink} href={companyProfile.tollFree.href}>
              Call Team ONS: {companyProfile.tollFree.display}
            </a>
          </div>
          <div className={styles.actionGrid}>
            {customerActions.map(({ title, description, href, icon: Icon }) => (
              <Link key={href} href={href} className={styles.actionCard}>
                <Icon size={28} strokeWidth={1.65} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
