// /about/ — a route the owner's plan change added. Its job: tell the visitor
// who runs this tool and how a tap becomes a stable reading, and say plainly
// what the site does not do. The method section carries the site's tape motif
// (uneven taps settling into even marks — the same figure the tool prints)
// because that is the arithmetic the page explains. It ends on the tool's own
// verb: one action back to the pad. Every word the code writes comes from
// lib/ui-strings.ts; the sections render in content/about.json's order.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { id?: string; title?: string; body?: string };
type SectionShape = { id: string; title?: string; body?: string; items?: Item[] };
type Props = { content: PageContent; config: SiteConfig; route: Route };

// The tape motif in its compact form: the marks start uneven on the left,
// where the taps land, and settle into even spacing on the right, where the
// reading is stable. Drawn from the same tokens as the home figure.
const UNEVEN = [44, 118, 168, 244, 284, 352];
const EVEN = [430, 478, 526, 574, 622];

function AboutTape({ alt, caption }: { alt: string; caption: string }) {
  const tick = (x: number, i: number, even: boolean) => (
    <line
      key={`${even ? "e" : "u"}${i}`}
      x1={x}
      y1={even ? 26 : 30}
      x2={x}
      y2={even ? 54 : 50}
      stroke="#f25c05"
      strokeWidth={even ? 5 : 4}
      strokeLinecap="round"
    />
  );
  return (
    <figure className="tape-figure tape-figure-compact">
      <svg viewBox="0 0 640 80" role="img" aria-label={alt}>
        <rect x="0" y="14" width="640" height="52" rx="9" fill="#17130f" />
        {UNEVEN.map((x, i) => tick(x, i, false))}
        {EVEN.map((x, i) => tick(x, i, true))}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export default function AboutPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const method =
    sections.find((s) => s.id === "how-it-works") ??
    sections.find((s) => s.id === "how-a-result-is-made");
  const others = sections.filter((s) => s !== method);
  const faq = (content as unknown as { faq?: Array<{ question: string; answer: string }> }).faq ?? [];

  // In-copy link lives in the copy itself: content/about.json marks
  // "heart-rate self-checks" as a markdown link to /heart-rate-tap/, which
  // inline() renders (lib/content.ts). The words stay exactly as written.

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
        </section>
        {method ? (
          <Section id={method.id} title={method.title}>
            {method.body ? <p>{inline(method.body)}</p> : null}
            <AboutTape alt={t.aboutFigureAlt} caption={t.aboutFigureCaption} />
            {method.items?.length ? (
              <ul className="ss-doc-items">
                {method.items.map((item) => (
                  <li key={item.id ?? item.title}>
                    <h3>{item.title}</h3>
                    <p>{inline(item.body ?? "")}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ) : null}
        {others.map((s, i) => (
          <Section key={s.id ?? i} id={s.id} title={s.title}>
            {s.body ? <p>{inline(s.body)}</p> : null}
            {s.items?.length ? (
              <ul className="ss-doc-items">
                {s.items.map((item) => (
                  <li key={item.id ?? item.title}>
                    <h3>{item.title}</h3>
                    <p>{inline(item.body ?? "")}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}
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
