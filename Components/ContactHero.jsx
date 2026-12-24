
import Image from "next/image";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  ArrowRight,
  CheckCircle,
  Truck,
  Shield,
  HeadphonesIcon,
  Navigation,
  Building2,
  ExternalLink,
} from "lucide-react";

import { companyProfile } from "../lib/company/companyProfile";
import { officeLocations } from "../lib/company/officeLocations";

const reasons = [
  {
    icon: HeadphonesIcon,
    title: "Dedicated Support",
    description:
      "Connect directly with our team for your logistics and shipment requirements.",
  },
  {
    icon: Truck,
    title: "End-to-End Logistics",
    description:
      "Customs clearance, freight forwarding and international logistics solutions.",
  },
  {
    icon: Shield,
    title: "Since 2004",
    description:
      "Supporting businesses with import-export and logistics services.",
  },
];

function getFullAddress(office) {
  const { address } = office;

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

function getMapsSearchUrl(office) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    getFullAddress(office)
  )}`;
}

function getMapsEmbedUrl(office) {
  return `https://www.google.com/maps?q=${encodeURIComponent(
    getFullAddress(office)
  )}&output=embed`;
}

function formatDay(day) {
  return day.charAt(0).toUpperCase() + day.slice(1);
}

function formatTime(time) {
  if (!time) return null;

  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;

  return `${displayHours}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function getWorkingHours(workingHours) {
  if (!workingHours) return [];

  return Object.entries(workingHours).map(([day, hours]) => ({
    day: formatDay(day),
    hours: hours
      ? (() => {
          const [open, close] = hours.split("-");
          return `${formatTime(open)} – ${formatTime(close)}`;
        })()
      : "Closed",
  }));
}

function OfficeCard({ office }) {
  const address = getFullAddress(office);
  const primaryPhone =
    office.phoneNumbers.find((phone) => phone.primary) ||
    office.phoneNumbers[0];

  
  return (
    <article
      id={`${office.id}-office`}
      className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden flex flex-col"
    >
      <div className="p-7 md:p-8 flex-1">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>

            <div>
              <p className="text-xs uppercase tracking-wider font-semibold text-blue-600">
                {office.officeType}
              </p>
              <h3 className="text-xl font-bold text-gray-900">
                {office.city}
              </h3>
            </div>
          </div>

          <span className="text-xs font-medium text-gray-500 bg-gray-100 rounded-full px-3 py-1.5">
            India
          </span>
        </div>

        <p className="text-sm font-semibold text-gray-900 mb-2">
          {office.name}
        </p>

        <div className="flex items-start gap-3 mb-6">
          <MapPin className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
          <p className="text-sm text-gray-600 leading-relaxed">
            {address}
          </p>
        </div>

        <div className="border-t border-gray-100 pt-5 space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Phone className="w-4 h-4 text-blue-600" />
              <h4 className="text-sm font-semibold text-gray-900">
                Office Contact
              </h4>
            </div>

            <div className="space-y-2 pl-6">
              {office.phoneNumbers.map((phone) => (
                <div key={phone.number}>
                  <a
                    href={phone.href}
                    className="text-sm text-blue-700 font-medium hover:underline"
                  >
                    {phone.display}
                  </a>

                  {phone.primary && (
                    <span className="ml-2 text-[10px] uppercase tracking-wide text-gray-400">
                      Primary
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
  <div className="flex items-center gap-2 mb-3">
    <Mail className="w-4 h-4 text-blue-600" />
    <h4 className="text-sm font-semibold text-gray-900">
      Email Contacts
    </h4>
  </div>

  <div className="pl-6 space-y-2">
    {office.emails?.map((email) => (
      <div key={email.address}>
        <p className="text-xs text-gray-500 mb-0.5">
          {email.label}
          {email.primary && (
            <span className="ml-2 text-blue-600 font-medium">
              Primary
            </span>
          )}
        </p>

        <a
          href={`mailto:${email.address}`}
          className="text-sm text-blue-700 hover:underline break-all"
        >
          {email.address}
        </a>
      </div>
    ))}
  </div>
</div>

                  
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <h4 className="text-sm font-semibold text-gray-900">
                Working Hours
              </h4>
            </div>

            <div className="pl-6">
              <p className="text-sm font-medium text-gray-800">
                9:30 AM – 8:00 PM
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Monday – Saturday
              </p>
            </div>
          </div>

        </div> 

        
      <div className="border-t border-gray-100 p-5 bg-gray-50 flex flex-wrap gap-3">
        <a
          href={getMapsSearchUrl(office)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 flex-1 min-w-[130px] rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition"
        >
          <Navigation className="w-4 h-4" />
          Directions
        </a>

        <a
          href={office.googleBusinessProfileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 flex-1 min-w-[130px] rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-800 hover:border-blue-300 hover:text-blue-700 transition"
        >
          Google Profile
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      <div className="h-64 border-t border-gray-200">
        <iframe
          src={getMapsEmbedUrl(office)}
          width="100%"
          height="100%"
          style={{ border: 0 }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          title={`${office.displayName} map`}
        />
      </div>
    </article>
  );
}

export default function ContactHero() {
  const offices = Object.values(officeLocations);

  return (
    <section className="bg-white">
      {/* HERO */}
      <div className="relative min-h-[560px] flex items-center overflow-hidden bg-slate-950">
        <Image
          src="/contactUs.jpg"
          alt="Contact ONS Logistics India for freight forwarding and customs clearance"
          fill
          priority
          className="object-cover opacity-75"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/75 via-slate-900/55 to-blue-950/35" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 w-full py-24">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-200 mb-7">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              ONS Logistics India · Established {companyProfile.foundingDate}
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight mb-6">
              Contact{" "}
              <span className="text-blue-400">
                {companyProfile.name}
              </span>
            </h1>

            <p className="text-lg md:text-xl text-slate-300 leading-relaxed max-w-2xl mb-5">
              {companyProfile.legalName} operates its head office in
              Ludhiana, Punjab, and a branch office in Dwarka, New Delhi.
              Both offices are part of the same company and serve customers
              across India and worldwide.
            </p>

            <p className="text-sm text-slate-400 max-w-2xl mb-9">
              Contact either office directly for customs clearance,
              international freight forwarding, air freight, sea freight
              and import-export logistics enquiries.
            </p>

            <div className="flex flex-wrap gap-3">
              <a
                href="#office-locations"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-4 text-sm font-semibold text-white hover:bg-blue-500 transition"
              >
                Find Our Offices
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href={`tel:${companyProfile.tollFree.number}`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-4 text-sm font-semibold text-white hover:bg-white/20 transition"
              >
                <Phone className="w-4 h-4" />
                {companyProfile.tollFree.display}
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* COMPANY IDENTITY */}
      <div className="bg-blue-600 text-white">
        <div className="max-w-7xl mx-auto px-6 py-8 grid md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <Building2 className="w-6 h-6 shrink-0" />
            <div>
              <p className="font-semibold text-sm">One legal company</p>
              <p className="text-sm text-blue-100 mt-1">
                {companyProfile.legalName}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin className="w-6 h-6 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Two office locations</p>
              <p className="text-sm text-blue-100 mt-1">
                Ludhiana Head Office and Delhi Branch Office
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <CheckCircle className="w-6 h-6 shrink-0" />
            <div>
              <p className="font-semibold text-sm">Shared company contacts</p>
              <p className="text-sm text-blue-100 mt-1">
                One central email and toll-free number
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* OFFICES */}
      <div
        id="office-locations"
        className="max-w-7xl mx-auto px-6 py-20 scroll-mt-24"
      >
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-600 mb-3">
            Our locations
          </p>

          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Visit or contact our offices
          </h2>

          <p className="text-gray-600 leading-relaxed">
            ONS Logistics India operates from two office locations.
            Choose the office most convenient for your enquiry and
            contact its team directly.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-7 items-start">
          {offices.map((office) => (
            <OfficeCard key={office.id} office={office} />
          ))}
        </div>
      </div>

      {/* CENTRAL CONTACT */}
      <div className="max-w-7xl mx-auto px-6 pb-20">
        <div className="rounded-3xl bg-slate-950 p-8 md:p-12 text-white">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <p className="text-blue-400 uppercase tracking-widest text-xs font-semibold mb-3">
                Central company contact
              </p>

              <h2 className="text-3xl font-bold mb-4">
                Need assistance with your shipment?
              </h2>

              <p className="text-slate-300 text-sm leading-relaxed">
                You can reach ONS Logistics India through our shared
                company contact channels, regardless of which office
                you need to speak with.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <a
                href={`tel:${companyProfile.tollFree.number}`}
                className="flex items-center gap-4 rounded-2xl bg-white/10 border border-white/10 p-5 hover:bg-white/15 transition"
              >
                <Phone className="w-6 h-6 text-blue-400" />
                <div>
                  <p className="text-xs text-slate-400">
                    Toll-free number
                  </p>
                  <p className="font-semibold text-lg">
                    {companyProfile.tollFree.display}
                  </p>
                </div>
              </a>

              <a
                href={`mailto:${companyProfile.email}`}
                className="flex items-center gap-4 rounded-2xl bg-white/10 border border-white/10 p-5 hover:bg-white/15 transition"
              >
                <Mail className="w-6 h-6 text-blue-400" />
                <div>
                  <p className="text-xs text-slate-400">
                    Official company email
                  </p>
                  <p className="font-semibold">
                    {companyProfile.email}
                  </p>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
