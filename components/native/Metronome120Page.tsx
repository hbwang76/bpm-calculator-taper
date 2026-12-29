// /120-bpm-metronome/ — the 120 BPM metronome guide, in the same family as
// /how-to-find-bpm-of-a-song/: same header, footer, type, palette and section
// components (no new look, no new dependency, no new tool). The words render
// content/120-bpm-metronome.json exactly as written; the copy's markdown
// links and **bold** emphasis render through rich()/inline(), and its links
// hand the reader to the homepage tap tool, the tempo-terms guide and the
// Ableton detection guide — all of which this copy already names inline.
import type { ReactNode } from "react";

import { Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";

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
 * lines, a run of "- " lines becomes the list it is. */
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

export default function Metronome120Page({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  const ctas = (content.ctas ?? []) as unknown as CtaShape[];
  // Content only: like the other guide pages, the tool itself lives on the
  // homepage and the copy's links hand the reader there.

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
        {sections.map((s) => (
          <Section key={s.id} id={s.id} title={s.title}>
            {s.body ? bodyBlocks(s.body) : null}
          </Section>
        ))}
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
