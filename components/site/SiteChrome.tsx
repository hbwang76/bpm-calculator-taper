"use client";

// The site's shared chrome: one header row and one footer, rendered by every
// page. The words come from lib/ui-strings.ts; the links come from
// lib/site-config.json — SiteHeader renders config.nav with aria-current and
// the brand from config.brandLogo, SiteFooter renders config.footerGroups and
// config.footerNote. The current page's link is marked from the optional
// currentPath prop when a page passes it, otherwise from the router
// (usePathname). This is a free-first launch: the tool is free, no sign-up,
// and payments are not connected (publicSalesAllowed=false), so the chrome
// sells nothing and shows no account control — no sign-in, no checkout.
// Header and footer are .ss-lines grids, so their rows sit on the same
// feature line the kit's sections draw: the whole page shares one edge.
import { usePathname } from "next/navigation";
import { SiteEvents } from "../SiteEvents";
import { uiStringsFor } from "../../lib/ui-strings";
import type { SiteConfig } from "../../lib/site-config";

const hamburger = (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 6h14M3 10h14M3 14h14" />
  </svg>
);

// "/pricing/" and "/pricing" name the same page in a trailing-slash build.
const normalize = (p: string) => (p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p);

const current = (link: { href: string }, path: string) =>
  normalize(link.href) === normalize(path) ? "page" : undefined;

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const t = uiStringsFor(config.language);
  const routerPath = usePathname();
  const path = currentPath ?? routerPath ?? "/";
  const brand = (config.title || "BPM Calculator Taper").split(" – ")[0];
  const links = config.nav ?? [];
  return (
    <>
      <a className="ss-skip" href="#main">
        {t.skipToContent}
      </a>
      <header className="ss-header ss-lines">
        <div className="ss-container ss-header-row">
          <a className="ss-brand brand" href="/">
            <span className="ss-brand-mark" aria-hidden="true">
              {config.brandLogo ? <img src={config.brandLogo} alt="" width={32} height={32} /> : null}
            </span>
            <span className="ss-brand-name">{brand}</span>
          </a>
          <nav className="ss-header-nav" aria-label={t.menu}>
            {links.map((link) => (
              <a key={link.href} href={link.href} aria-current={current(link, path)}>
                {link.label}
              </a>
            ))}
          </nav>
          <div className="ss-header-actions">
            <details className="ss-header-menu">
              <summary aria-label={t.menuOpen}>{hamburger}</summary>
              <nav className="ss-header-drawer" aria-label={t.menu}>
                {links.map((link) => (
                  <a key={link.href} href={link.href} aria-current={current(link, path)}>
                    {link.label}
                  </a>
                ))}
              </nav>
            </details>
          </div>
        </div>
        <SiteEvents />
      </header>
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <footer className="ss-footer ss-lines">
      <div className="ss-container">
        <div className="ss-footer-columns">
          {(config.footerGroups ?? []).map((group) => (
            <section className="ss-footer-group" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {config.footerNote ? <p className="ss-footer-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
