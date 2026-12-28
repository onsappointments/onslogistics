"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Menu, X } from "lucide-react";
import { companyProfile } from "@/lib/company/companyProfile";
import { customsLinks, resourceLinks, toolLinks, utilityLinks } from "./content";
import styles from "./navigation.module.css";

function LanguageSelect({ value, options, onChange }) {
  return (
    <label className={styles.languageSelect}>
      <Globe size={15} aria-hidden="true" />
      <span className={styles.screenReaderOnly}>Language</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(({ value: language, label }) => (
          <option key={language} value={language}>{label}</option>
        ))}
      </select>
    </label>
  );
}

function DesktopGroup({ group, open, setOpen }) {
  const dropdownId = `renewal-menu-${group.id}`;
  if (!group.links) {
    return <li><Link className={styles.navLink} href={group.href}>{group.title}</Link></li>;
  }

  return (
    <li className={styles.dropdown} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null);
    }}>
      <button
        id={`renewal-trigger-${group.id}`}
        type="button"
        className={styles.navLink}
        aria-expanded={open}
        aria-controls={dropdownId}
        onClick={() => setOpen(open ? null : group.id)}
      >
        {group.title}
        <ChevronDown size={16} aria-hidden="true" className={open ? styles.rotated : undefined} />
      </button>
      {open && (
        <ul className={styles.dropdownPanel} id={dropdownId}>
          {group.links.map(({ title, href }) => (
            <li key={href}>
              <Link href={href} onClick={() => setOpen(null)}>{title}</Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function MobileGroup({ group, close }) {
  if (!group.links) {
    return <Link className={styles.mobileLink} href={group.href} onClick={close}>{group.title}</Link>;
  }
  return (
    <details className={styles.mobileGroup}>
      <summary>{group.title}<ChevronDown size={17} aria-hidden="true" /></summary>
      <ul>
        {group.links.map(({ title, href }) => (
          <li key={href}><Link href={href} onClick={close}>{title}</Link></li>
        ))}
      </ul>
    </details>
  );
}

export default function RenewalNavbar({
  services,
  containerLinks,
  selectedLang,
  langOptions,
  switchLanguage,
  isMobileOpen,
  setIsMobileOpen,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);
  const closeMobile = () => setIsMobileOpen(false);

  const groups = [
    {
      id: "services",
      title: "Services",
      links: [
        { title: "All services", href: "/services" },
        ...services.map(({ name, href }) => ({ title: name, href })),
        { title: "Industries we serve", href: "/industries" },
      ],
    },
    { id: "customs", title: "Customs", links: customsLinks },
    { id: "specialised", title: "Specialised cargo", href: "/#specialized" },
    {
      id: "tools",
      title: "EXIM tools",
      links: [
        ...toolLinks.filter(({ href }) => !href.startsWith("/container-dimensions/")),
        ...containerLinks.map(({ name, href }) => ({ title: name, href })),
      ],
    },
    { id: "resources", title: "Resources", links: resourceLinks },
    { id: "contact", title: "Contact", href: "/contact" },
  ];

  useEffect(() => {
    const handleOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) {
        setOpenMenu(null);
        setIsMobileOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    const desktop = window.matchMedia("(min-width: 1160px)");
    const onDesktopChange = () => {
      setOpenMenu(null);
      setIsMobileOpen(false);
    };
    desktop.addEventListener("change", onDesktopChange);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      desktop.removeEventListener("change", onDesktopChange);
    };
  }, [setIsMobileOpen]);

  function handleKeyDown(event) {
    if (event.key !== "Escape") return;
    if (isMobileOpen) {
      closeMobile();
      toggleRef.current?.focus();
    } else if (openMenu) {
      document.getElementById(`renewal-trigger-${openMenu}`)?.focus();
      setOpenMenu(null);
    }
  }

  return (
    <header
      id="site-navbar"
      ref={headerRef}
      className={styles.header}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setOpenMenu(null);
          setIsMobileOpen(false);
        }
      }}
    >
      <div className={styles.utilityBar}>
        <div className={styles.utilityInner}>
          <div className={styles.utilityLeft}>
            <span>India</span>
            <LanguageSelect value={selectedLang} options={langOptions} onChange={switchLanguage} />
          </div>
          <nav className={styles.utilityLinks} aria-label="Customer navigation">
            {utilityLinks.map(({ title, href }) => (
              <Link key={href} href={href}>{title}</Link>
            ))}
            <a href={companyProfile.tollFree.href}>{companyProfile.tollFree.display}</a>
          </nav>
        </div>
      </div>
      <div className={styles.mainBar}>
        <Link href="/" aria-label="ONS Logistics home" className={styles.brand} onClick={closeMobile}>
          <Image src="/logo.png" alt="" width={44} height={44} priority className={styles.logo} />
          <span className={styles.wordmark}>
            ONS Logistics
            <span>India Pvt. Ltd.</span>
          </span>
        </Link>
        <nav aria-label="Main navigation" className={styles.desktopNavigation}>
          <ul>
            {groups.map((group) => (
              <DesktopGroup key={group.id} group={group} open={openMenu === group.id} setOpen={setOpenMenu} />
            ))}
          </ul>
        </nav>
        <div className={styles.actions}>
          <Link href="/request-quote" className={styles.quote} onClick={closeMobile}>Get a quote</Link>
          <button
            ref={toggleRef}
            className={styles.toggle}
            type="button"
            aria-label={isMobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMobileOpen}
            aria-controls="renewal-mobile-menu"
            onClick={() => setIsMobileOpen((previous) => !previous)}
          >
            {isMobileOpen ? <X size={25} aria-hidden="true" /> : <Menu size={25} aria-hidden="true" />}
          </button>
        </div>
      </div>
      {isMobileOpen && (
        <>
          <button className={styles.backdrop} type="button" aria-label="Close menu" tabIndex={-1} onClick={closeMobile} />
          <nav id="renewal-mobile-menu" className={styles.mobileMenu} aria-label="Mobile navigation">
            <Link href="/" className={styles.mobileLink} onClick={closeMobile}>Home</Link>
            {groups.map((group) => <MobileGroup key={group.id} group={group} close={closeMobile} />)}
            <div className={styles.mobileUtilities}>
              {utilityLinks.map(({ title, href }) => (
                <Link key={href} href={href} onClick={closeMobile}>{title}</Link>
              ))}
              <a href={companyProfile.tollFree.href}>{companyProfile.tollFree.display}</a>
            </div>
            <div className={styles.mobileLanguage}>
              <span>India / Language</span>
              <LanguageSelect value={selectedLang} options={langOptions} onChange={switchLanguage} />
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
