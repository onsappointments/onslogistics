# Homepage UI renewal

The renewed homepage is composed in `app/page.tsx`. Its presentation lives in this
directory; the existing shared layout, footer, live chat, authentication provider,
SEO metadata, API routes and application pages have not been replaced.

## Components

- `HomeHero` and `CustomerCentre`: entry point and task-oriented customer links.
- `SolutionsSection`: service card summaries from `content.js`, paired with the
  canonical service images and slugs in `lib/servicesData.js`.
- `CustomsSection`, `SpecialisedCargoSection` and `MoowrSection`: additions from
  the carrier-inspired concept using the existing service, appointment, quote and
  government-scheme destinations, with the original concept images stored in
  `public/home-renewal/`.
- `HomeHero` also renders the existing `Featuredarticletoast.jsx` in the image
  panel to preserve the timed article popup without obstructing the mobile title.
- `KnowledgeSection`: existing learning paths, tools and featured article
  metadata from `lib/data.js`; rendered on the server rather than duplicating the
  article catalogue in client state.
- `CompanySection`, `TrustSection` and `ContactSection`: company, certification
  and contact information; office details use the existing company modules.
- `RenewalNavbar`: selected only for `/` by the existing `Components/Navbar.jsx`.
  It reuses the existing language selection, mobile menu state and service links.
- `Components/home/GlobalLogisticsMap.jsx`: the existing geography, ports,
  routes and pan/zoom behavior, with refreshed presentation.

The CSS modules scope styles to the renewed page and header. The homepage header
has the existing 72px mobile offset and a 32px desktop utility bar at the
1160px breakpoint; update both CSS modules together if those dimensions change.

## Integration guardrails

- Keep forms and business logic on their existing routes. Homepage links should
  lead to those pages rather than introducing duplicate submissions or services.
- Add service cards only for valid keys in `lib/servicesData.js`.
- Use existing article slugs, routes, local assets, and company contact data.
- Do not change shared navigation behavior, metadata or application flows for
  other routes as part of homepage-only design work.

## Review checklist

Run the repository's usual development/build commands using its configured
environment. Check the home page at desktop, tablet and mobile sizes; open and
close navigation groups with pointer and keyboard; verify language selection,
tracking, quotation, appointment, authentication and resource destinations.
Confirm existing non-home pages still use the original navbar. Test live form
submissions and portal flows in a staging environment with test credentials,
not against production customer records.
