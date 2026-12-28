import HomeHero from "@/Components/home/renewal/HomeHero";
import CustomerCentre from "@/Components/home/renewal/CustomerCentre";
import SolutionsSection from "@/Components/home/renewal/SolutionsSection";
import KnowledgeSection from "@/Components/home/renewal/KnowledgeSection";
import GlobalLogisticsMap from "@/Components/home/GlobalLogisticsMap";
import {
  CompanySection,
  ContactSection,
  TrustSection,
} from "@/Components/home/renewal/CompanySection";
import styles from "@/Components/home/renewal/home.module.css";

export default function Home() {
  return (
    <div className={styles.page}>
      <HomeHero />
      <CustomerCentre />
      <SolutionsSection />
      <KnowledgeSection />
      <CompanySection />
      <GlobalLogisticsMap />
      <TrustSection />
      <ContactSection />
    </div>
  );
}
