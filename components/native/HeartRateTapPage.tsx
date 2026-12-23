// /heart-rate-tap/ — the post-launch heart-rate scene page (PRD): the
// homepage's tap engine reused unchanged, framed for pulse counting. The
// words render content/heart-rate-tap.json exactly as written; the page's
// one addition is the link into "our about page", where the method
// walk-through lives, with /about/ linking back the same way.
import { Cards, Closing, Faq, HeroTool, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import TapBpmCalculator from "./TapBpmCalculator";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";

type Props = { content: PageContent; config: SiteConfig; route: Route };

export default function HeartRateTapPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const faq = content.faq ?? [];
  const ctas = content.ctas ?? [];
  // The page's own closing: the last copy section becomes the return-to-tool
  // band, its CTAs rendered as written ("Tap your pulse" points back at the
  // pad above; "Measure a song's tempo" goes to the homepage's tool).
  const closing = sections.find((section) => section.id === "measure-music-instead");
  const before = sections.filter((section) => section.id !== closing?.id);

  // In-copy link lives in the copy itself: content/heart-rate-tap.json marks
  // "our about page" as a markdown link to /about/, which inline() renders
  // (lib/content.ts). The words stay exactly as the copy agent wrote them.

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool title={content.h1} intro={inline(content.heroText)}>
          <TapBpmCalculator strings={t} />
        </HeroTool>
        {before.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body ? <p>{inline(section.body)}</p> : null}
            {section.items?.length ? (
              <Cards>
                {section.items.map((item, index) => (
                  <article className="card" key={item.title ?? index}>
                    <h3>{item.title}</h3>
                    <p>{inline(item.body)}</p>
                  </article>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry, index) => ({ key: String(index), question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body}
            action={ctas.map((cta) => (
              <a key={cta.label} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.primary ? "#tool" : cta.href}>
                {cta.label}
              </a>
            ))}
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
