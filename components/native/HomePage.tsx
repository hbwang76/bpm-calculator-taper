// The home page: the tap tool is the first screen (the approved comp's
// markup), then the sections in content/home.json's order, the FAQ, and the
// closing section that returns to the tool.
import { Cards, Faq, HeroTool, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import TapBpmCalculator from "./TapBpmCalculator";
import { uiStringsFor } from "../../lib/ui-strings";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";

type ItemShape = { id?: string; title?: string; body?: string };
type TableShape = {
  caption?: string;
  columns?: string[];
  lastCheckedAt?: string;
  sourceUrl?: string;
  rows?: Array<{ cells?: string[]; sourceUrl?: string }>;
};
type SectionShape = { id: string; title?: string; body?: string; items?: ItemShape[]; table?: TableShape };
type FaqShape = { question: string; answer: string };

// The how-it-works figure, drawn in code from the tape motif: the tick marks
// the taps print — uneven and leaning on the left, settling in the middle,
// evenly spaced like a punched practice tape on the right.
const UNEVEN: Array<{ x: number; h: number; r: number }> = [
  { x: 22, h: 34, r: -7 }, { x: 40, h: 22, r: 9 }, { x: 52, h: 30, r: -4 },
  { x: 84, h: 24, r: 8 }, { x: 108, h: 33, r: -9 }, { x: 152, h: 25, r: 5 },
  { x: 176, h: 31, r: -6 }, { x: 224, h: 23, r: 10 }, { x: 248, h: 30, r: -5 },
  { x: 296, h: 27, r: 6 },
];
const SETTLING: Array<{ x: number; h: number; r: number }> = [
  { x: 336, h: 28, r: -3 }, { x: 366, h: 29, r: 3 }, { x: 394, h: 28, r: -2 }, { x: 423, h: 29, r: 2 },
];
const EVEN: Array<{ x: number; h: number }> = [
  { x: 472, h: 28 }, { x: 508, h: 28 }, { x: 544, h: 28 }, { x: 580, h: 28 }, { x: 616, h: 28 },
];

const TAPE_ALT =
  "A horizontal strip of tick marks: on the left they are uneven and leaning, in the middle they begin to align, on the right they sit evenly spaced like a punched practice tape";

function TapeFigure() {
  return (
    <figure className="tape-figure">
      <svg viewBox="0 0 640 112" role="img" aria-label={TAPE_ALT}>
        <rect x="0" y="26" width="640" height="60" rx="10" fill="#17130f" />
        {UNEVEN.map((tick, i) => (
          <rect key={`u${i}`} x={tick.x - 2.5} y={56 - tick.h / 2} width={5} height={tick.h} rx={2.5} fill="#f0e9dc" transform={`rotate(${tick.r} ${tick.x} 56)`} />
        ))}
        {SETTLING.map((tick, i) => (
          <rect key={`s${i}`} x={tick.x - 2.5} y={56 - tick.h / 2} width={5} height={tick.h} rx={2.5} fill="#f0e9dc" transform={`rotate(${tick.r} ${tick.x} 56)`} />
        ))}
        {EVEN.map((tick, i) => (
          <rect key={`e${i}`} x={tick.x - 2.5} y={56 - tick.h / 2} width={5} height={tick.h} rx={2.5} fill="#f0e9dc" />
        ))}
      </svg>
      <figcaption>Every tap prints a tick. As your intervals even out, the marks settle and the reading stops moving.</figcaption>
    </figure>
  );
}

export default function HomePage({ route, content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  const t = uiStringsFor(config.language);
  const path = route?.path ?? "/";
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  const ctas = (content.ctas ?? []) as unknown as Array<{ label?: string; href?: string }>;
  const primaryCta = ctas[0]?.label ?? t.toolPad;
  const closing = sections.find((s) => s.id === "get-started");
  const table = sections.find((s) => s.id === "tempo-reference")?.table;
  const source = table?.rows?.find((row) => row.sourceUrl)?.sourceUrl ?? table?.sourceUrl;
  const checked = table?.lastCheckedAt;

  const card = (item: ItemShape, index: number) => (
    <article className="card" key={item.id ?? index}>
      <h3>{item.title}</h3>
      <p>{inline(item.body ?? "")}</p>
    </article>
  );

  const render = (s: SectionShape) => {
    if (s.id === "how-it-works") {
      return (
        <Section key={s.id} id={s.id} title={s.title} lead={s.body} band>
          <Cards>{(s.items ?? []).map(card)}</Cards>
          <TapeFigure />
        </Section>
      );
    }
    if (s.id === "use-cases") {
      return (
        <Section key={s.id} id={s.id} title={s.title} lead={s.body}>
          <Cards>{(s.items ?? []).map(card)}</Cards>
        </Section>
      );
    }
    if (s.id === "tempo-reference") {
      return (
        <Section key={s.id} id={s.id} title={s.title} lead={s.body} band>
          <div className="ss-scroll">
          <table>
            <caption>{table?.caption}</caption>
            <thead>
              <tr>
                {(table?.columns ?? []).map((column, i) => (
                  <th scope="col" key={i}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(table?.rows ?? []).map((row, i) => (
                <tr key={i}>
                  {(row.cells ?? []).map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {source ? (
            <p className="ss-source">
              {checked ? (
                <>{t.checkedLabel} <time dateTime={checked}>{checked}</time> · </>
              ) : null}
              {t.sourceLabel}{" "}
              <a href={source} rel="noopener">
                {new URL(source).host}
              </a>
            </p>
          ) : null}
        </Section>
      );
    }
    return (
      <Section key={s.id} id={s.id} title={s.title}>
        <p>{inline(s.body ?? "")}</p>
      </Section>
    );
  };

  return (
    <>
      <SiteHeader config={config} currentPath={path} />
      <main id="main">
        <HeroTool title={content.h1 ?? content.title} intro={inline(content.heroText)}>
          <TapBpmCalculator strings={t} />
        </HeroTool>
        {sections.filter((s) => s.id !== "get-started").map(render)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry, i) => ({ key: String(i), question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Section id={closing.id} title={closing.title} band className="ss-closing">
            <p>{inline(closing.body ?? "")}</p>
            {(closing.items ?? []).map((item, i) => (
              <p key={item.id ?? i}>{inline(item.body ?? "")}</p>
            ))}
            <div className="ss-closing-action">
              <a className="ss-primary" href="#tool">{primaryCta}</a>
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
