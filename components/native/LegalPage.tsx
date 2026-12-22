// The shared shell for the four legal documents (privacy, terms, cookies,
// refund). These pages are not composed: the route contract wants the
// document's own h1, its hero text, its sections in the approved order, the
// last-updated date the schema carries, and a way back to the tool.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { inline, Section } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type Doc = { id?: string; title?: string; body?: string };
type Props = { content: PageContent; config: SiteConfig; route: Route };

export default function LegalPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const schema = (content as { schema?: { dateModified?: string } }).schema;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main" className="wrap">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {updated ? (
            <p className="ss-updated">
              {t.updatedOn} <time dateTime={updated}>{updated}</time>
            </p>
          ) : null}
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
        </section>
        {content.sections.map((s, i) => {
          const doc = s as unknown as Doc;
          return (
            <Section key={doc.id ?? i} id={doc.id} title={doc.title}>
              <p>{inline(doc.body ?? "")}</p>
            </Section>
          );
        })}
        <p className="ss-quiet-back">
          <a href="/">{t.backToTool}</a>
        </p>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
