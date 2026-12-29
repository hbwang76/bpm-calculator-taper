// /ableton-find-bpm-of-clip/ — the Ableton clip guide: how to read the tempo
// Live's clip analysis already measured, the half/double trap, and the tap
// check that verifies the number. Same guide family as
// /how-to-find-bpm-of-a-song/ (page hero, sections, FAQ, one closing action):
// the guide teaches and hands the reader to the tool's own page — the
// homepage tap tool the copy points at — so the tool lives in one place and
// nothing new runs behind this page. The words render
// content/ableton-find-bpm-of-clip.json exactly as written; the copy's
// markdown links (the homepage tool, the auto-detect page, the song guide,
// the in-page anchor) render through inline() (lib/content.ts), its
// **bold** as <strong>, and the step list renders as equal-width Cards.
import type { ReactNode } from "react";

import { Cards, Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { id?: string; title?: string; body?: string };
type SectionShape = { id: string; title?: string; body?: string; items?: Item[] };
type CtaShape = { label: string; href: string; primary?: boolean };
type FaqShape = { question: string; answer: string };
type Props = { content: PageContent; config: SiteConfig; route: Route };

/** The copy's own emphasis: **bold** marks become <strong>; everything else,
 * including the copy's markdown links, passes through inline() untouched. */
function rich(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(/\*\*([^*]+)\*\*/g)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(inline(text.slice(last, at)));
    parts.push(<strong key={`b${at}`}>{inline(match[1])}</strong>);
    last = at + match[0].length;
  }
  if (last < text.length) parts.push(inline(text.slice(last)));
  return parts;
}

/** A section body renders as the copy wrote it: paragraphs split on blank
 * lines; the copy carries no "- " lists of its own, but the splitter keeps
 * the same behaviour as the other guide pages in this family. */
function bodyBlocks(body: string): ReactNode {
  const blocks = body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  return blocks.map((block, index) => {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((line) => line.startsWith("- "))) {
      return (
        <ul key={index}>
          {lines.map((line, i) => (
            <li key={i}>{rich(line.slice(2))}</li>
          ))}
        </ul>
      );
    }
    return <p key={index}>{rich(block)}</p>;
  });
}

export default function AbletonFindBpmOfClipPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  const ctas = (content.ctas ?? []) as unknown as CtaShape[];
  // The guide only teaches: the copy hands the reader to the tool's own
  // page (the homepage) at the moment the verification step is explained,
  // so the tool lives in one place. No embedded instrument on this page.

  const sectionNode = (s: SectionShape) => (
    <Section key={s.id} id={s.id} title={s.title}>
      {s.body ? bodyBlocks(s.body) : null}
      {s.items?.length ? (
        <Cards>
          {s.items.map((item, index) => (
            <article className="card" key={item.id ?? item.title ?? index}>
              <h3>{item.title}</h3>
              <p>{inline(item.body ?? "")}</p>
            </article>
          ))}
        </Cards>
      ) : null}
    </Section>
  );

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{rich(content.heroText)}</p> : null}
          {ctas.length ? (
            <div className="ss-hero-cta">
              {ctas.map((cta) => (
                <a
                  key={cta.label}
                  className={cta.primary ? "ss-primary" : "ss-secondary"}
                  href={cta.href}
                >
                  {cta.label}
                </a>
              ))}
            </div>
          ) : null}
        </section>
        {sections.map(sectionNode)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq
              items={faq.map((entry, index) => ({
                key: String(index),
                question: entry.question,
                answer: entry.answer,
              }))}
            />
          </Section>
        ) : null}
        <Section id="closing" band className="ss-closing">
          <div className="ss-closing-action">
            <a className="ss-primary" href="/">
              {t.closingTapNow}
            </a>
          </div>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
