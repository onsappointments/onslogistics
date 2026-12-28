// Homepage navigation and presentation data. The underlying routes, forms,
// service definitions and article content remain owned by the existing app.
import {
  CalendarDays,
  ClipboardList,
  Container,
  Globe2,
  LayoutDashboard,
  MapPin,
  PackageSearch,
  Workflow,
  HelpCircle,
  Calculator,
  BookOpen,
  GraduationCap,
  Landmark,
} from "lucide-react";

export const customerActions = [
  {
    title: "Track a shipment",
    description: "Check your shipment status and milestones.",
    href: "/tracking",
    icon: PackageSearch,
  },
  {
    title: "Request a quote",
    description: "Tell us about your cargo and get a freight estimate.",
    href: "/request-quote",
    icon: ClipboardList,
  },
  {
    title: "Book an appointment",
    description: "Speak to our logistics and customs specialists.",
    href: "/book-appointment",
    icon: CalendarDays,
  },
  {
    title: "Customer portal",
    description: "Sign in to access your quotes and shipment records.",
    href: "/login",
    icon: LayoutDashboard,
  },
];

export const solutionCards = [
  {
    slug: "sea-freight",
    title: "Sea freight",
    description: "Flexible FCL, LCL and international ocean freight coordination.",
  },
  {
    slug: "air-freight",
    title: "Air freight",
    description: "Time-sensitive and high-value cargo, coordinated worldwide.",
  },
  {
    slug: "customs-clearance",
    title: "Customs clearance",
    description: "Import and export customs support, documentation and compliance.",
  },
  {
    slug: "freight-forwarding",
    title: "Freight forwarding",
    description: "End-to-end cargo coordination across sea, air and land.",
  },
  {
    slug: "road-transportation",
    title: "Road transportation",
    description: "Inland container movement and dependable road logistics.",
  },
  {
    slug: "import-export-consultation",
    title: "EXIM consultation",
    description: "Practical guidance for new and experienced importers and exporters.",
  },
  {
    slug: "licensing",
    title: "Trade licensing",
    description: "Assistance with IEC, DGFT documentation and trade licensing.",
  },
];

// Enquiries use the existing quote workflow; do not create separate forms.
export const specialisedCargoCards = [
  {
    title: "Vehicle shipping",
    image: "/home-renewal/vehicle.webp",
    imageAlt: "Illustrative vehicle preparation for international transportation",
    description: "Cars, motorcycles, tractors and jeeps. Ask about eligible routes and destination requirements.",
    href: "/request-quote",
    cta: "Vehicle shipping enquiry",
  },
  {
    title: "Household goods",
    image: "/home-renewal/personal.webp",
    imageAlt: "Illustrative careful packing of household furniture",
    description: "Personal effects, furniture and relocation cargo, with care and documentation guidance.",
    href: "/request-quote",
    cta: "Personal cargo enquiry",
  },
  {
    title: "Industrial & project cargo",
    image: "/home-renewal/factory.webp",
    imageAlt: "Illustrative industrial machinery and factory operations",
    description: "Manufacturing equipment, industrial components and specialised freight planning.",
    href: "/services/freight-forwarding",
    cta: "Explore industrial freight",
  },
];

export const toolLinks = [
  { title: "CBM calculator", href: "/tools/cbm-calculator", icon: Calculator },
  { title: "Import duty calculator", href: "/tools/import-duty-calculator", icon: Calculator },
  { title: "Standard containers", href: "/container-dimensions/standard", icon: Container },
  { title: "Special containers", href: "/container-dimensions/special", icon: Container },
  { title: "Trade intelligence", href: "/global-trade-intelligence", icon: Globe2 },
];

export const learningLinks = [
  {
    title: "Government schemes",
    description: "Explore trade incentives, authorisations and key schemes.",
    href: "/resources/government-schemes",
    icon: Landmark,
  },
  {
    title: "Interactive flowcharts",
    description: "See import, export and customs processes step by step.",
    href: "/resources/flowchart",
    icon: Workflow,
  },
  {
    title: "Frequently asked questions",
    description: "Find answers to common shipping and trade questions.",
    href: "/resources/faq",
    icon: HelpCircle,
  },
  {
    title: "Trade flashcards",
    description: "Learn essential terminology and procedures.",
    href: "/resources/flashcards",
    icon: GraduationCap,
  },
];

export const resourceLinks = [
  { title: "All articles and guides", href: "/resources", icon: BookOpen },
  ...learningLinks,
];

export const utilityLinks = [
  { title: "Track shipment", href: "/tracking" },
  { title: "Book appointment", href: "/book-appointment" },
  { title: "Find an office", href: "/contact", icon: MapPin },
  { title: "Login", href: "/login" },
  { title: "Register", href: "/register" },
];

export const customsLinks = [
  { title: "Customs overview", href: "/#customs" },
  { title: "Customs clearance", href: "/services/customs-clearance" },
  { title: "Customs clearance in Ludhiana", href: "/customs-clearance/ludhiana" },
  { title: "Trade licensing", href: "/services/licensing" },
  { title: "Import / export consultation", href: "/services/import-export-consultation" },
  { title: "MOOWR", href: "/#moowr" },
];

export const trustMetrics = [
  { value: "Since 2004", label: "Serving businesses" },
  { value: "50+", label: "Countries served" },
  { value: "10k+", label: "Shipments delivered" },
  { value: "24/7", label: "Shipment support" },
];

export const certifications = [
  { image: "/concor.png", text: "CONCOR empanelled CHA" },
  { image: "/crissCross.png", text: "Member" },
  { image: "/msme.png", text: "MSME registered" },
  { image: "/dgos.png", text: "MTO registration" },
];
