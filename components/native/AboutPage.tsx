// /about/ — the trust page: who makes the site, how the tap method works,
// where the taps go. It renders content/about.json's approved copy as it
// stands, in the pricing page's family: same header and footer, same hero,
// Sections, Cards and Faq, and the same quiet return to the tool. Phrases the
// copy itself names ("our contact page", "the tap tool") become links to
// those pages; the words are untouched.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { Cards, Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { id?: string; title?: string; body?: string };
type SectionShape = { id?: string; title?: string; body?: string; items?: Item[] };
type Props = { content: PageContent; config: SiteConfig; route: Route };

// Links inside the frozen copy: the phrase stays, the page it names goes live.
const sectionLinks: Record<string, Array<[string, string]>> = {
  "who-makes-it": [["our contact page", "[our contact page](/contact/)"]],
  "where-to-go": [
    ["the tap tool", "[the tap tool](/)"],
    ["our contact page", "[our contact page](/contact/)"],
  ],
};

function withLinks(sectionId: string | undefined, body: string): string {
  const pairs = sectionId ? sectionLinks[sectionId] : undefined;
  if (!pairs) return body;
  let out = body;
  for (const [phrase, markdown] of pairs) out = out.replace(phrase, markdown);
  return out;
}

const tipCard = (item: Item, index: number) => (
  <article className="card" key={item.id ?? index}>
    <h3>{item.title}</h3>
    <p>{inline(item.body ?? "")}</p>
  </article>
);

export default function AboutPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const primaryCta = content.ctas?.find((cta) => cta.primary) ?? content.ctas?.[0];
  const sections = content.sections as unknown as SectionShape[];
  const hasFaqSection = sections.some((s) => s.id === "faq");
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
        </section>
        {sections.map((section, i) => (
          <Section
            key={section.id ?? i}
            id={section.id}
            title={section.title}
            lead={section.id === "who-makes-it" || section.id === "where-to-go" ? inline(withLinks(section.id, section.body ?? "")) : section.body}
          >
            {section.id === "accuracy-tips" && Array.isArray(section.items) && section.items.length > 0 ? (
              <Cards>{section.items.map(tipCard)}</Cards>
            ) : null}
          </Section>
        ))}
        {!hasFaqSection && Array.isArray(content.faq) && content.faq.length > 0 ? (
          <Section id="faq" title={t.faqTitleAbout}>
            <Faq items={content.faq} />
          </Section>
        ) : null}
        <p className="ss-quiet-back">
          <a href="/">{primaryCta?.label ?? t.backToTool}</a>
        </p>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
