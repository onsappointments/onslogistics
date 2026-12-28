import Image from "next/image";
import Link from "next/link";
import { specialisedCargoCards } from "./content";
import styles from "./home.module.css";
import features from "./feature-sections.module.css";

function CargoCard({ card }) {
  return (
    <article className={features.cargoCard}>
      <div className={features.cargoPhoto}>
        <Image
          src={card.image}
          alt={card.imageAlt}
          fill
          sizes="(max-width: 767px) 100vw, 33vw"
          className={styles.coverImage}
        />
      </div>
      <div className={features.cargoBody}>
        <h3>{card.title}</h3>
        <p>{card.description}</p>
        <Link href={card.href} className={features.cargoLink}>
          {card.cta}
        </Link>
      </div>
    </article>
  );
}

export default function SpecialisedCargoSection() {
  return (
    <section id="specialized" className={styles.section} aria-labelledby="specialized-heading">
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>More than containers</p>
            <h2 id="specialized-heading">Specialised cargo. Personal service.</h2>
            <p className={styles.sectionDescription}>
              Explore freight for your business, equipment, vehicles and personal
              effects. All movement is subject to cargo eligibility and
              destination regulations.
            </p>
          </div>
        </div>
        <div className={features.cargoGrid}>
          {specialisedCargoCards.map((card) => <CargoCard key={card.title} card={card} />)}
        </div>
      </div>
    </section>
  );
}
