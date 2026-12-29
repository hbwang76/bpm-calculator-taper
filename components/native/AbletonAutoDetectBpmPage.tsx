// /ableton-auto-detect-bpm/ — tool_adjacent content page: how Ableton Live's
// automatic tempo detection works, and the browser alternative answered by the
// site's existing tap tool. The tool is the site's existing engine, embedded
// here exactly as the homepage embeds it (HeroTool + TapBpmCalculator): the
// copy's heroText points at "the tool at the top of this page", so the tool
// sits on the first screen and nothing new runs behind it. Same family as
// /how-to-find-bpm-of-a-song/: page hero, sections, FAQ, one closing action
// back to the tool. The words render content/ableton-auto-detect-bpm.json
// exactly as written; the copy's markdown links (the homepage, the guide to
// finding a song's BPM, the in-page anchor) render through inline(), its
// **bold** as <strong> and its single-asterisk *proposes* as <em>.
import type { ReactNode } from "react";

import { Faq, HeroTool, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import TapBpmCalculator from "./TapBpmCalculator";

type Item = { id?: string; title?: string; body?: string };
type SectionShape = { id: string; title?: string; body?: string; items?: Item[] };
type FaqShape = { question: string; answer: string };
type Props = { content: PageContent; config: SiteConfig; route: Route };

/** The copy's own emphasis: **bold** as <strong>, single-asterisk pairs as
 * <em>, and its markdown links pass through inline() untouched. */
function rich(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(/\*\*([^*]+)\*\*|\*([^*]+)\*/g)) {
    const at = match.index ?? 0;
    if (at > last) parts.push(inline(text.slice(last, at)));
    if (match[1] !== undefined) {
      parts.push(<strong key={`b${at}`}>{inline(match[1])}</strong>);
    } else {
      parts.push(<em key={`i${at}`}>{inline(match[2] ?? "")}</em>);
    }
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

export default function AbletonAutoDetectBpmPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  // No ctas on this page in the copy: the tool is on this page's first
  // screen, and the closing action returns the reader to it.

  const sectionNode = (s: SectionShape) => (
    <Section key={s.id} id={s.id} title={s.title}>
      {s.body ? bodyBlocks(s.body) : null}
      {s.items?.length ? (
        <ul>
          {s.items.map((item, index) => (
            <li key={item.id ?? item.title ?? index}>{rich(item.body ?? "")}</li>
          ))}
        </ul>
      ) : null}
    </Section>
  );

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <HeroTool
          id="tool"
          title={content.h1 ?? content.title}
          intro={content.heroText ? rich(content.heroText) : undefined}
        >
          <TapBpmCalculator strings={t} />
        </HeroTool>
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
        {/* The page-file's own related-guide link: the reader whose question is
            about one clip inside a Live set, not the whole song. */}
        <Section id="related">
          <p>
            Working with a single clip instead of a whole song? See{" "}
            <a href="/ableton-find-bpm-of-clip/">how to find the BPM of a clip in Ableton Live</a>{" "}
            — read the clip&apos;s Seg. BPM box, fix a half-or-double reading and verify it by tapping.
            And when the tempo you are working toward is a fixed target, see{" "}
            <a href="/120-bpm-metronome/">what a 120 BPM metronome sounds like and how to use it</a>.
          </p>
        </Section>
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
