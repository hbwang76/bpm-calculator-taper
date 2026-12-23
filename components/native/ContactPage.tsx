// /contact/ — the page's role: a genuine, working way to reach the site's
// owner. On the desktop the form follows the "what to write about" topics so
// the visitor knows what to put in it first; on a phone the form moves to the
// front (.ss-contact-flow reorders it) because a small screen should meet the
// action before the long explanation. The approved copy's sections render in
// the array's order, and the page ends with the way back to the tool. Every
// word the code writes comes from lib/ui-strings.ts.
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
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  // The page's last-updated marker, the same one the legal pages carry
  // (.ss-updated, t.updatedOn): the date the copy's schema commits.
  const schema = (content as { schema?: { dateModified?: string } }).schema;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  const writeIdx = sections.findIndex((s) => s.id === "what-to-write");
  const beforeForm = writeIdx === -1 ? [] : sections.slice(0, writeIdx + 1);
  const afterForm = writeIdx === -1 ? sections : sections.slice(writeIdx + 1);

  const renderSection = (s: SectionShape, i: number) => (
    <Section key={s.id ?? i} id={s.id} title={s.title} lead={s.body}>
      {Array.isArray(s.items) && s.items.length > 0 ? (
        <ul className="ss-contact-topics">
          {s.items.map((item) => (
            <li key={item.id ?? item.title}>
              <h3>{item.title}</h3>
              <p>{inline(item.body ?? "")}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
          {updated ? (
            <p className="ss-updated">
              {t.updatedOn} <time dateTime={updated}>{updated}</time>
            </p>
          ) : null}
        </section>
        <div className="ss-contact-flow">
          {beforeForm.map(renderSection)}
          <section className="ss-contact-block ss-section ss-lines" aria-label={t.contactFormTitle}>
            <div className="ss-container">
              <h2>{t.contactFormTitle}</h2>
              <ContactForm strings={t} />
            </div>
          </section>
          {afterForm.map(renderSection)}
        </div>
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
