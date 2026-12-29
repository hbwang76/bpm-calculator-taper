// /how-to-find-bpm-of-a-song/ — the reserved P1 guide (SEO contract, target
// keyword "find bpm of a song"): two verified ways to find a song's tempo.
// The guide teaches; the tool itself lives in one place, on the homepage,
// and the copy hands the reader there at the moment the tapping method is
// explained (post-launch finding: a guide page must not embed the whole
// working tool). Also carries the worked multiplication shown explicitly and the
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
  // The guide only teaches: the copy hands the reader to the tool's own
  // page (the homepage) at the moment the tapping method is explained, so
  // the tool lives in one place. No embedded instrument on this page.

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
        {/* The page-file's own related-guide link: the reader who wants the
            DAW's automatic reading instead of a manual method lands here. */}
        <Section id="related">
          <p>
            Using a DAW instead of tapping? See{" "}
            <a href="/ableton-auto-detect-bpm/">how Ableton Live auto-detects a song&apos;s BPM</a>{" "}
            — what Live does, where the detected tempo shows and when its reading is wrong. Or, if
            your tempo question is about one clip inside a Live set, read{" "}
            <a href="/ableton-find-bpm-of-clip/">how to find the BPM of a clip in Ableton Live</a>.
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
