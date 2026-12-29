// /tempo-terms/ — the tempo-terms guide, in the same family as
// /how-to-find-bpm-of-a-song/: same header, footer, type, palette and section
// components (no new look, no new dependency). The words render
// content/tempo-terms.json exactly as written; the copy's markdown links
// render through inline()/rich(), and the one thing the copy promises that a
// plain renderer cannot do — "every BPM figure links into the homepage tap
// tool" — is done here: each table row's BPM figure is wrapped in a link to
// /?bpm=NN, which pre-sets the homepage tool's reference-beat playback to
// that speed (components/native/TapBpmCalculator.tsx reads the query).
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

/** Where the figure plays: a range's midpoint, or the single figure itself
 * for a row like "176 BPM and above". */
function bpmHref(lo: number, hi: number | undefined): string {
  return `/?bpm=${hi === undefined ? lo : Math.round((lo + hi) / 2)}`;
}

/** The copy promises every BPM figure links into the homepage tap tool, so a
 * card title like "Largo — 40–60 BPM" keeps its words but its "40–60 BPM"
 * figure becomes the link that plays that speed ("176 BPM and above" links
 * on the figure itself). Titles without a BPM figure stay plain text. */
function linkedTitle(title: string): ReactNode {
  const match = title.match(/(\d+)(?:–(\d+))?\s*BPM/);
  if (!match) return title;
  const at = match.index ?? 0;
  const lo = Number(match[1]);
  const hi = match[2] !== undefined ? Number(match[2]) : undefined;
  return (
    <>
      {title.slice(0, at)}
      <a href={bpmHref(lo, hi)}>{title.slice(at, at + match[0].length)}</a>
      {title.slice(at + match[0].length)}
    </>
  );
}

export default function TempoTermsPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  const ctas = (content.ctas ?? []) as unknown as CtaShape[];
  // Content only: like the other guide pages, the tool itself lives on the
  // homepage and the copy's links hand the reader there.

  const sectionNode = (s: SectionShape) => (
    <Section key={s.id} id={s.id} title={s.title}>
      {s.body ? bodyBlocks(s.body) : null}
      {s.items?.length ? (
        <Cards>
          {s.items.map((item, index) => (
            <article className="card" key={item.id ?? item.title ?? index}>
              <h3>{item.title ? linkedTitle(item.title) : null}</h3>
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
        {/* The page-file's own related-guide link: the reader who now knows the
            markings wants to hear one of the speeds it names. */}
        <Section id="related">
          <p>
            Want to hear one of these markings at full speed? Read{" "}
            <a href="/120-bpm-metronome/">what a 120 BPM metronome sounds like and how to use it</a>{" "}
            — one tempo, played and explained, from the Moderato–Allegro border.
          </p>
        </Section>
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
