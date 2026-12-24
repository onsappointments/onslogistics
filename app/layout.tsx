// app/layout.tsx
// @ts-ignore: side-effect import for global CSS
import "./globals.css";
import Navbar from "../Components/Navbar";
import Footer from "../Components/Footer";
import LiveChat from "../Components/LiveChat";
import SessionWrapper from "../Components/SessionWrapper";
import Script from "next/script";
import { useMemo, type ReactNode } from "react";

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL!),
  alternates: { canonical: "/" },
  title: "ONS Logistics India – Global Shipping & Freight Services",
  description:
    "Reliable global shipping, custom broker ,freight forwarding, Air & Sea freight, customs clearance, and supply chain solutions by ONS Logistics India Pvt Ltd.",
};



interface RootLayoutProps {
  children: ReactNode ;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body suppressHydrationWarning className="bg-[--color-background] text-gray-900 antialiased">

        {/* 🔹 Hidden Google Translate mount point */}
        <div
          id="google_translate_element"
          style={{ position: "absolute", left: "-9999px", top: 0 }}
        />

        {/* 🔹 Google Translate Init (CLEAN) */}
        <Script
          id="google-translate-init"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              function googleTranslateElementInit() {
                new google.translate.TranslateElement({
                  pageLanguage: 'en',
                  includedLanguages: 'en,es,hi,zh-CN,ru,ar',
                  autoDisplay: false
                }, 'google_translate_element');
              }

              // Observe language change via HTML class
              const observer = new MutationObserver(() => {
                const navbar = document.getElementById('site-navbar');
                if (!navbar) return;

                const isTranslated =
                  document.documentElement.classList.contains('translated-ltr') ||
                  document.documentElement.classList.contains('translated-rtl');

                navbar.style.top = isTranslated ? '40px' : '0px';
              });

              observer.observe(document.documentElement, {
                attributes: true,
                attributeFilter: ['class']
              });
            `,
          }}
        />

        {/* 🔹 Google Translate Script */}
        <Script
          src="//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"
          strategy="afterInteractive"
        />

        <SessionWrapper>
          <Navbar/>
          <main className="pt-[72px] min-h-screen ">{children}</main>
          <Footer />
        </SessionWrapper>

        <LiveChat />

        {/* 🔹 Google Analytics */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
          strategy="afterInteractive"
        />
        <Script
          id="ga-init"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}');
            `,
          }}
        />
        
<Script
  id="org-schema"
  type="application/ld+json"
  dangerouslySetInnerHTML={{
    __html: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": "https://www.onslog.com/#organization",

      name: "ONS Logistics India",
      legalName: "ONS Logistics (I) Pvt. Ltd.",

      url: "https://www.onslog.com",
      logo: "https://www.onslog.com/logo.png",
      image: "https://www.onslog.com/og-image.jpg",

      description:
        "ONS Logistics (I) Pvt. Ltd. is an established Custom House Agent, customs broker and international freight forwarding company. Since 2004, the company has provided import and export logistics solutions to businesses, manufacturers, traders, NRIs and first-time importers and exporters across India and worldwide.",

      foundingDate: "2004",

      email: "info@onslog.com",

      telephone: "+9118008907365",

      contactPoint: {
        "@type": "ContactPoint",
        telephone: "+9118008907365",
        email: "info@onslog.com",
        contactType: "customer support",
        areaServed: "IN",
        availableLanguage: [
          "English",
          "Hindi",
          "Punjabi"
        ]
      },

      subOrganization: [
        {
          "@id": "https://www.onslog.com/contact#ludhiana-office"
        },
        {
          "@id": "https://www.onslog.com/contact#delhi-office"
        }
      ],

      areaServed: {
        "@type": "Country",
        name: "India"
      },

      knowsAbout: [
        "Customs Clearance",
        "Custom House Agency",
        "Customs Brokerage",
        "International Freight Forwarding",
        "Air Freight",
        "Sea Freight",
        "Import Export Documentation",
        "Commercial Cargo",
        "Personal Baggage",
        "Transfer of Residence Shipments",
        "Warehousing",
        "Global Supply Chain Solutions"
      ]
    })
  }}
/>

      </body>
    </html>
  );
}
