import {
  Facebook,
  Instagram,
  Linkedin,
  Twitter,
  Mail,
  Phone,
  MapPin,
  Clock,
} from "lucide-react";
import Image from "next/image";
import { companyProfile } from "../lib/company/companyProfile";
import { officeLocations } from "../lib/company/officeLocations";

function getOfficeAddress(office) {
  const address = office.address;

  return [
    address.streetAddress,
    address.city,
    address.state,
    address.postalCode,
    address.country === "IN" ? "India" : address.country,
  ]
    .filter(Boolean)
    .join(", ");
}

function getOfficeEmails(office) {
  // Supports both the newer emails[] structure and the older email field.
  if (office.emails?.length) return office.emails;

  return office.email
    ? [{ label: "Office Email", address: office.email, primary: true }]
    : [];
}

export default function Footer() {
  const services = [
    { name: "Freight Forwarding", href: "/services/freight-forwarding" },
    { name: "Road Transportation", href: "/services/road-transportation" },
    { name: "Sea Cargo", href: "/services/sea-freight" },
    { name: "Air Cargo", href: "/services/air-freight" },
    { name: "Licensing", href: "/services/licensing" },
    { name: "Export / Import Consultation", href: "/services/import-export-consultation" },
    { name: "Custom Clearance", href: "/services/customs-clearance" },
  ];
  const resources = [
    { name: "Blogs", href: "/resources" },
    { name: "Flowchart", href: "/resources/flowchart" },
    { name: "FAQs", href: "/resources/faq" },
    { name: "Flashcards", href: "/resources/flashcards" },
    { name: "Government Schemes", href: "/resources/government-schemes" },
    { name: "CBM Calculator", href: "/tools/cbm-calculator" },
    { name: "Import Duty Calculator", href: "/tools/import-duty-calculator" },
  ];

    const containerDimension = [
      { name: "Standard Containers", href: "/container-dimensions/standard" },
      { name: "Special Containers", href: "/container-dimensions/special" },
    ];
    

  return (
    <footer className="bg-white text-gray-900">
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slideInLeft {
          from {
            opacity: 0;
            transform: translateX(-30px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(30px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .fade-in {
          animation: fadeIn 0.6s ease-out;
        }

        .fade-in-delay-1 {
          animation: fadeIn 0.6s ease-out 0.1s backwards;
        }

        .fade-in-delay-2 {
          animation: fadeIn 0.6s ease-out 0.2s backwards;
        }

        .fade-in-delay-3 {
          animation: fadeIn 0.6s ease-out 0.3s backwards;
        }

        .slide-in-left {
          animation: slideInLeft 0.6s ease-out;
        }

        .slide-in-right {
          animation: slideInRight 0.6s ease-out;
        }
      `}</style>

      {/* Main Footer */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-12 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Company Info */}
          <div className="flex flex-col space-y-4 sm:space-y-6 sm:col-span-2 lg:col-span-1 fade-in">
            <div className="flex items-center gap-3 group">
              <div className="transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                <Image src={"/logo.png"} alt="ONS Logistics India Pvt Ltd logo" width={70} height={70} />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 transition-colors duration-300 group-hover:text-blue-600">
                ONS Logistics India Pvt Ltd
              </h2>
            </div>

            <p className="text-sm sm:text-md leading-relaxed text-gray-900 max-w-md lg:max-w-xs transition-all duration-300 hover:text-gray-700">
              Leading provider of end-to-end logistics solutions. We deliver
              excellence in shipping, customs clearance, and supply chain
              management across India and globally.
            </p>

            <div className="flex gap-3 sm:gap-4 pt-2">
              <a
                href="https://www.facebook.com/onslogisticsindia"
                target="_blank"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-slate-900 flex items-center justify-center hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-all duration-300 hover:scale-110 hover:-translate-y-1 hover:shadow-lg"
              >
                <Facebook className="h-4 w-4 sm:h-5 sm:w-5" />
              </a>
              <a
                href="https://www.instagram.com/onslogistics486"
                target="_blank"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-slate-900 flex items-center justify-center hover:bg-gradient-to-br hover:from-purple-600 hover:to-pink-500 hover:text-white transition-all duration-300 hover:scale-110 hover:-translate-y-1 hover:shadow-lg"
              >
                <Instagram className="h-4 w-4 sm:h-5 sm:w-5" />
              </a>
              <a
                href="https://www.linkedin.com/in/anil-verma-62691333"
                target="_blank"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-slate-900 flex items-center justify-center hover:bg-blue-700 hover:text-white transition-all duration-300 hover:scale-110 hover:-translate-y-1 hover:shadow-lg"
              >
                <Linkedin className="h-4 w-4 sm:h-5 sm:w-5" />
              </a>
              <a
                href="https://x.com/OnsPvt"
                target="_blank"
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-full border border-slate-900 flex items-center justify-center hover:bg-sky-500 hover:text-white transition-all duration-300 hover:scale-110 hover:-translate-y-1 hover:shadow-lg"
              >
                <Twitter className="h-4 w-4 sm:h-5 sm:w-5" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="flex flex-col fade-in-delay-1">
            <h3 className="mb-4 sm:mb-6 text-sm sm:text-base font-semibold uppercase tracking-wider transition-colors duration-300 hover:text-blue-600">
              Quick Links
            </h3>
            <ul className="space-y-3 sm:space-y-4 text-sm">
              <li className="transform transition-all duration-300 hover:translate-x-2">
                <a
                  href="/"
                  className="hover:text-blue-600 transition-all duration-300 inline-block"
                >
                  → Home
                </a>
              </li>
              <li className="transform transition-all duration-300 hover:translate-x-2">
                <a
                  href="/#about"
                  className="hover:text-blue-600 transition-all duration-300 inline-block"
                >
                  → About Us
                </a>
              </li>
              <li className="transform transition-all duration-300 hover:translate-x-2">
                <a
                  href="/contact"
                  className="hover:text-blue-600 transition-all duration-300 inline-block"
                >
                  → Contact Us
                </a>
              </li>
              <li className="transform transition-all duration-300 hover:translate-x-2">
                <a
                  href="/tracking"
                  className="hover:text-blue-600 transition-all duration-300 inline-block"
                >
                  → Track Your Shipment
                </a>
              </li>
            </ul>
           
          </div>

          {/* Resources  Column */}
          <div className="flex flex-col fade-in-delay-2">
            <a
              href="/resources"
              className="mb-4 sm:mb-6 text-sm sm:text-base font-semibold uppercase tracking-wider transition-colors duration-300 hover:text-blue-600"
            >
              Resources
            </a>
            <ul className="space-y-3 sm:space-y-4 text-sm">
              {resources.map((resource, idx) => (
                <li
                  key={idx}
                  className="transform transition-all duration-300 hover:translate-x-2"
                >
                  <a
                    href={resource.href}
                    className="hover:text-blue-600 transition-all duration-300 inline-block"
                  >
                    → {resource.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          

          {/* Services Column */}
          <div className="flex flex-col fade-in-delay-2">
            <a
              href="/services"
              className="mb-4 sm:mb-6 text-sm sm:text-base font-semibold uppercase tracking-wider transition-colors duration-300 hover:text-blue-600"
            >
              Services
            </a>
            <ul className="space-y-3 sm:space-y-4 text-sm">
              {services.map((service, idx) => (
                <li
                  key={idx}
                  className="transform transition-all duration-300 hover:translate-x-2"
                >
                  <a
                    href={service.href}
                    className="hover:text-blue-600 transition-all duration-300 inline-block"
                  >
                    → {service.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

         

          

          
{/* Contact Info */}
<div className="flex flex-col fade-in-delay-3 lg:col-span-2">
  <h3 className="mb-5 text-sm sm:text-base font-semibold uppercase tracking-wider">
    Our Offices
  </h3>

  <div className="grid sm:grid-cols-2 gap-5">
    {Object.values(officeLocations).map((office) => (
      <div
        key={office.id}
        className="rounded-xl border border-gray-200 p-4 bg-gray-50"
      >
        <div className="flex items-center gap-2 mb-3">
          <MapPin className="h-5 w-5 text-blue-600 shrink-0" />

          <div>
            <h4 className="font-semibold text-gray-900 text-sm">
              {office.city}
            </h4>
            <p className="text-xs text-blue-600 font-medium">
              {office.officeType}
            </p>
          </div>
        </div>

        <p className="text-xs text-gray-600 leading-relaxed mb-4">
          {getOfficeAddress(office)}
        </p>

        <div className="space-y-3">
          {office.phoneNumbers?.map((phone) => (
            <a
              key={phone.number}
              href={phone.href}
              className="flex items-start gap-2 text-xs text-gray-700 hover:text-blue-600 transition-colors"
            >
              <Phone className="h-4 w-4 text-blue-600 shrink-0" />
              {phone.display}
            </a>
          ))}

          {getOfficeEmails(office).map((email) => (
            <a
              key={email.address}
              href={`mailto:${email.address}`}
              className="flex items-start gap-2 text-xs text-gray-700 hover:text-blue-600 transition-colors break-all"
            >
              <Mail className="h-4 w-4 text-blue-600 shrink-0" />
              {email.address}
            </a>
          ))}
        </div>

        <a
          href={office.googleBusinessProfileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-blue-600 hover:text-blue-800"
        >
          View Google Business Profile
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    ))}
  </div>

  {/* Shared company contact */}
  <div className="mt-5 rounded-xl bg-blue-50 border border-blue-100 p-4">
    <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-3">
      Central Company Contact
    </p>

    <a
      href={companyProfile.tollFree.href}
      className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-blue-600 mb-2"
    >
      <Phone className="h-4 w-4 text-blue-600" />
      {companyProfile.tollFree.display}
    </a>

    <a
      href={`mailto:${companyProfile.email}`}
      className="flex items-center gap-2 text-sm text-gray-700 hover:text-blue-600"
    >
      <Mail className="h-4 w-4 text-blue-600" />
      {companyProfile.email}
    </a>
  </div>

  <a
    href="/contact"
    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-800"
  >
    View all office details
    <span aria-hidden="true">→</span>
  </a>
</div>


          {/* Containers Column */}
          <div className="flex flex-col fade-in-delay-2">
            <a
              href="/container-dimensions"
              className="mb-4 sm:mb-6 text-sm sm:text-base font-semibold uppercase tracking-wider transition-colors duration-300 hover:text-blue-600"
            >
              Container Dimensions
            </a>
            <ul className="space-y-3 sm:space-y-4 text-sm">
              {containerDimension.map((dimension, idx) => (
                <li
                  key={idx}
                  className="transform transition-all duration-300 hover:translate-x-2"
                >
                  <a
                    href={dimension.href}
                    className="hover:text-blue-600 transition-all duration-300 inline-block"
                  >
                    → {dimension.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>

      {/* Call to Action Bar */}
      <div className="bg-gray-300 py-6 sm:py-8 transition-all duration-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 sm:gap-6">
            <div className="text-center md:text-left slide-in-left">
              <h3 className="text-slate-900 font-semibold text-base sm:text-lg mb-1 transition-colors duration-300 hover:text-blue-600">
                Ready to streamline your logistics?
              </h3>
              <p className="text-gray-600 text-xs sm:text-sm transition-colors duration-300 hover:text-gray-800">
                Get a free quote or book a consultation today
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full md:w-auto slide-in-right">
              <a
                href="/request-quote"
                className="px-4 sm:px-6 py-2.5 sm:py-3 bg-white text-blue-600 font-semibold rounded-lg hover:bg-gray-100 transition-all duration-300 shadow-lg hover:shadow-xl text-center text-sm sm:text-base transform hover:-translate-y-1 hover:scale-105"
              >
                Request Quote
              </a>
              <a
                href="/book-appointment"
                className="px-4 sm:px-6 py-2.5 sm:py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-800 transition-all duration-300 shadow-lg hover:shadow-xl text-center text-sm sm:text-base transform hover:-translate-y-1 hover:scale-105"
              >
                Book Appointment
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t bg-gray-400 py-4 sm:py-6 transition-all duration-300">
        <p className="text-center text-xs sm:text-sm text-slate-900 px-4 transition-all duration-300 hover:text-blue-600">
          © {new Date().getFullYear()} ONS Logistics India Pvt. Ltd. All Rights
          Reserved.
        </p>
      </div>
    </footer>
  );
}