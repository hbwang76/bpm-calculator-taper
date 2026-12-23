// The shared shell for the four legal documents (privacy, terms, cookies,
// refund). These pages are not composed: the route contract wants the
// document's own h1, its hero text, the one primary call to action the copy
// carries (privacy and terms and refund each name the way back to the tool),
// its sections in the approved order — plain prose, item lists and numbered
// steps where the copy has them — its FAQ when one is approved, the
// last-updated date the schema carries, and a quiet way back to the tool.
// Every word the code writes comes from lib/ui-strings.ts.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type Doc = { id?: string; title?: string; body?: string; anchors?: string[]; items?: Doc[]; steps?: Doc[] };
type FaqShape = { question: string; answer: string };
type Props = { content: PageContent; config: SiteConfig; route: Route };

export default function LegalPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const schema = (content as { schema?: { dateModified?: string } }).schema;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  const ctas = (content as unknown as { ctas?: Array<{ label?: string; href?: string }> }).ctas ?? [];
  const primaryCta = ctas.find((cta) => cta.label && cta.href);
  const faq = (content as unknown as { faq?: FaqShape[] }).faq ?? [];
  // Frozen anchor aliases: sections the document's frozen contract names that
  // the rewritten copy folds elsewhere still land somewhere real, so
  // #the-service, #fair-use, #your-responsibility, #refund… resolve. They sit
  // on the section's own paragraph (a reading part), never as bare children —
  // a bare span would make the section non-reading and drop it from the page
  // index and the reading grid.
  const heroAnchors = (content as unknown as { heroAnchors?: string[] }).heroAnchors ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {heroAnchors.map((anchor) => (
            <span key={anchor} id={anchor} />
          ))}
          {updated ? (
            <p className="ss-updated">
              {t.updatedOn} <time dateTime={updated}>{updated}</time>
            </p>
          ) : null}
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
          {primaryCta ? (
            <p className="ss-hero-cta">
              <a className="ss-primary" href={primaryCta.href}>
                {primaryCta.label}
              </a>
            </p>
          ) : null}
        </section>
        {content.sections.map((s, i) => {
          const doc = s as unknown as Doc;
          return (
            <Section key={doc.id ?? i} id={doc.id} title={doc.title}>
              {doc.body ? (
                <p id={doc.anchors?.[0]}>
                  {(doc.anchors ?? []).slice(1).map((anchor) => (
                    <span key={anchor} id={anchor} />
                  ))}
                  {inline(doc.body)}
                </p>
              ) : (doc.anchors ?? []).length ? (
                <p>
                  {(doc.anchors ?? []).map((anchor) => (
                    <span key={anchor} id={anchor} />
                  ))}
                </p>
              ) : null}
              {doc.steps?.length ? (
                <ol className="ss-steps">
                  {doc.steps.map((step, k) => (
                    <li key={step.id ?? k}>
                      <h3>{step.title}</h3>
                      <p>{inline(step.body ?? "")}</p>
                    </li>
                  ))}
                </ol>
              ) : null}
              {doc.items?.length ? (
                <ul className="ss-doc-items">
                  {doc.items.map((item, k) => (
                    <li key={item.id ?? item.title ?? k}>
                      <h3>{item.title}</h3>
                      <p>{inline(item.body ?? "")}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </Section>
          );
        })}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq
              items={faq.map((entry, i) => ({
                key: String(i),
                question: entry.question,
                answer: entry.answer,
              }))}
            />
          </Section>
        ) : null}
        <p className="ss-quiet-back">
          <a href="/">{t.backToTool}</a>
        </p>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
