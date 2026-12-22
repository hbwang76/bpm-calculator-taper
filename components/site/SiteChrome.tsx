// The site's shared chrome: one header row and one footer, rendered by every
// page. The words come from lib/ui-strings.ts; the links come from
// lib/site-config.json — SiteHeader renders config.nav with aria-current and
// the brand from config.brandLogo, SiteFooter renders config.footerGroups and
// config.footerNote. The account area (the site's sign-in control, the
// platform starter) sits at the header's right end and in the phone menu: it
// shows its disabled "coming soon" state until the owner adds the Google
// sign-in keys, and turns itself on once they are on the Worker. Payments are
// not connected (publicSalesAllowed=false), so the chrome sells nothing: no
// checkout control.
import { AccountArea } from "../AccountArea";
import { SiteEvents } from "../SiteEvents";
import { uiStringsFor } from "../../lib/ui-strings";
import type { SiteConfig } from "../../lib/site-config";

const hamburger = (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M3 6h14M3 10h14M3 14h14" />
  </svg>
);

const current = (link: { href: string }, path: string) => (link.href === path ? "page" : undefined);

export function SiteHeader({ config, path = "/" }: { config: SiteConfig; path?: string }) {
  const t = uiStringsFor(config.language);
  const brand = (config.title || "BPM Calculator Tap").split(" – ")[0];
  const links = config.nav ?? [];
  return (
    <>
      <a className="ss-skip" href="#main">
        {t.skipToContent}
      </a>
      <header className="ss-header">
        <div className="wrap ss-header-row">
          <a className="brand" href="/">
            {config.brandLogo ? (
              <img className="brand-mark" src={config.brandLogo} alt="" width={28} height={28} />
            ) : null}
            <span>{brand}</span>
          </a>
          <nav className="ss-nav" aria-label={t.menu}>
            {links.map((link) => (
              <a key={link.href} href={link.href} aria-current={current(link, path)}>
                {link.label}
              </a>
            ))}
          </nav>
          <AccountArea />
          <details className="ss-mobile-nav">
            <summary className="ss-menu-btn" aria-label={t.menuOpen}>
              {hamburger}
            </summary>
            <nav className="ss-mobile-drawer" aria-label={t.menu}>
              {links.map((link) => (
                <a key={link.href} href={link.href} aria-current={current(link, path)}>
                  {link.label}
                </a>
              ))}
              <AccountArea layout="list" />
            </nav>
          </details>
        </div>
        <SiteEvents />
      </header>
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <footer className="ss-footer">
      <div className="wrap">
        <div className="cols">
          {(config.footerGroups ?? []).map((group) => (
            <div className="col" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href}>{link.label}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {config.footerNote ? <p className="note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
