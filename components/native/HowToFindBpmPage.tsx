// /how-to-find-bpm-of-a-song/ — the reserved P1 guide (SEO contract, target
// keyword "find bpm of a song"): two verified ways to find a song's tempo,
// with the tap tool embedded right after the tapping method so the reader
// can test on the spot, the worked multiplication shown explicitly, and the
// half-beat fix for the one misread people actually make. The words render
// content/how-to-find-bpm-of-a-song.json exactly as written; the in-copy
// links (the homepage tool, the heart-rate page, in-page anchors) are
// markdown in the copy itself, rendered by inline() (lib/content.ts). Same
// family as /about/: page hero, sections, FAQ, one closing action back to
// the tool. The copy's **bold** emphasis renders as <strong>; its bodies
// carry their own "- " lists and the worked multiplication stands alone.
import type { ReactNode } from "react";

import { Cards, Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import TapBpmCalculator from "./TapBpmCalculator";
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
 * lines, a run of "- " lines becomes the list it is, and the worked
 * multiplication stands alone, emphasised. */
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
    if (/^\d+ beats × \d+ = \d+ BPM$/.test(block)) {
      return (
        <p key={index}>
          <strong>{block}</strong>
        </p>
      );
    }
    return <p key={index}>{rich(block)}</p>;
  });
}

export default function HowToFindBpmPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  const ctas = (content.ctas ?? []) as unknown as CtaShape[];
  // The tool sits right after the tapping method: the copy pins it there
  // ("The tap tool is embedded below this section"), so the reader taps the
  // moment that method is explained, then reads on to counting and the fix.
  const toolAt = sections.findIndex((s) => s.id === "method-1-tap");
  const beforeTool = toolAt === -1 ? sections : sections.slice(0, toolAt + 1);
  const afterTool = toolAt === -1 ? [] : sections.slice(toolAt + 1);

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
        {beforeTool.map(sectionNode)}
        <Section id="tool" band>
          <TapBpmCalculator strings={t} />
        </Section>
        {afterTool.map(sectionNode)}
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
            <a className="ss-primary" href="#tool">
              {t.closingTapNow}
            </a>
          </div>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
