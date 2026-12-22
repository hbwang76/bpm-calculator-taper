// /contact/ — the page's role: a genuine, working way to reach the site's
// owner. The form sits where the eye lands, the approved copy's sections
// follow it in the array's order, and the page ends with the way back to the
// tool. Every word the code writes comes from lib/ui-strings.ts.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { inline, Section } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import ContactForm from "./ContactForm";

type Topic = { id?: string; title?: string; body?: string };
type SectionShape = { id?: string; title?: string; body?: string; items?: Topic[] };
type Props = { content: PageContent; config: SiteConfig; route: Route };

export default function ContactPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
        </section>
        <section className="ss-contact-block" aria-label={t.contactFormTitle}>
          <h2>{t.contactFormTitle}</h2>
          <ContactForm strings={t} />
        </section>
        {content.sections.map((s, i) => {
          const section = s as unknown as SectionShape;
          return (
            <Section key={section.id ?? i} id={section.id} title={section.title} lead={section.body}>
              {Array.isArray(section.items) && section.items.length > 0 ? (
                <ul className="ss-contact-topics">
                  {section.items.map((item) => (
                    <li key={item.id ?? item.title}>
                      <h3>{item.title}</h3>
                      <p>{inline(item.body ?? "")}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          );
        })}
        <p className="ss-quiet-back">
          <a href="/about/">{t.aboutLink}</a>
          {" · "}
          <a href="/">{t.backToTool}</a>
        </p>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
