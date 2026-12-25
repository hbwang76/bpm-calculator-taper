// The home page: the tap tool is the first screen (the approved comp's
// markup), then the sections in content/home.json's order, the FAQ, and the
// closing section that returns to the tool.
import { Cards, Closing, Faq, HeroTool, Points, Section, inline } from "../Layout";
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
type SectionShape = { id: string; title?: string; body?: string; items?: ItemShape[]; steps?: ItemShape[]; table?: TableShape };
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

// The worked run drawn as tape: nine taps print nine ticks, the bracket
// spans the eight gaps between them, and the division under the tape is
// the one the conversion carries out (BPM = 60000 ÷ the average gap).
const GAPS_ALT =
  "A tape strip with nine ticks and a bracket over the eight gaps between them, labelled: eight gaps between nine taps, 4,000 ms of tapping; 4,000 ms divided by 8 gaps equals 500 ms per gap";

function GapsFigure() {
  const ticks = Array.from({ length: 9 }, (_, i) => 40 + i * 70);
  return (
    <figure className="tape-figure">
      <svg viewBox="0 0 640 150" role="img" aria-label={GAPS_ALT}>
        <rect x="0" y="20" width="640" height="48" rx="10" fill="#17130f" />
        {ticks.map((x, i) => (
          <rect key={i} x={x - 2.5} y="27" width="5" height="34" rx="2.5" fill="#f0e9dc" />
        ))}
        <path d="M40 78 v8 M600 78 v8 M40 86 H600" stroke="#a68a5a" strokeWidth="2" fill="none" />
        <text x="320" y="114" textAnchor="middle" fill="#c9bda9" fontSize="14">
          8 gaps between nine taps · 4,000 ms of tapping
        </text>
        <text x="320" y="140" textAnchor="middle" fill="#f4efe7" fontSize="16" fontWeight="600">
          4,000 ms ÷ 8 gaps = 500 ms per gap
        </text>
      </svg>
      <figcaption>The run above prints nine ticks. The eight gaps between them total 4,000 ms; averaged, one gap is 500 ms — one beat. Sixty of those beats fill a minute.</figcaption>
    </figure>
  );
}

// Why steadier taps narrow the 95% range, drawn as bands around the true
// tempo: the messier the run the wider the band; gaps that never leave
// 500 ms close the band to a single tick.
const RANGE_ALT =
  "Three bands around a centre line marked the true tempo: a wide band for a messy run, a narrow band for the worked example's gaps of 496 to 505 ms, and a single tick for gaps that never leave 500 ms";

function RangeFigure() {
  return (
    <figure className="tape-figure">
      <svg viewBox="0 0 640 190" role="img" aria-label={RANGE_ALT}>
        <text x="320" y="16" textAnchor="middle" fill="#f4efe7" fontSize="14" fontWeight="600">
          the true tempo
        </text>
        <line x1="320" y1="24" x2="320" y2="182" stroke="#a68a5a" strokeWidth="2" strokeDasharray="3 7" />
        <text x="160" y="47" textAnchor="end" fill="#c9bda9" fontSize="14">a messy run</text>
        <rect x="210" y="32" width="220" height="22" rx="11" fill="#f25c05" opacity="0.45" />
        <text x="160" y="107" textAnchor="end" fill="#c9bda9" fontSize="14">the worked run: gaps 496–505 ms</text>
        <rect x="292" y="92" width="56" height="22" rx="11" fill="#f25c05" opacity="0.8" />
        <text x="160" y="167" textAnchor="end" fill="#c9bda9" fontSize="14">every gap exactly 500 ms</text>
        <rect x="314" y="152" width="12" height="22" rx="6" fill="#f25c05" />
      </svg>
      <figcaption>The 95% range around the reading: the messier the run, the wider the band; the worked example's gaps hold it one BPM wide, and gaps that never leave 500 ms close it to a single figure.</figcaption>
    </figure>
  );
}

export default function HomePage({ route, content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  const t = uiStringsFor(config.language);
  const path = route?.path ?? "/";
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content.faq ?? []) as unknown as FaqShape[];
  const closing = sections.find((s) => s.id === "get-started");
  const table = sections.find((s) => s.id === "tempo-reference")?.table;

  const card = (item: ItemShape, index: number) => (
    <article className="card" key={item.id ?? index}>
      <h3>{item.title}</h3>
      <p>{inline(item.body ?? "")}</p>
    </article>
  );

  const renderTable = (tb?: TableShape) => {
    if (!tb?.rows?.length) return null;
    const src = tb.rows.find((row) => row.sourceUrl)?.sourceUrl ?? tb.sourceUrl;
    const checked = tb.lastCheckedAt;
    return (
      <>
        <div className="ss-scroll">
          <table>
            <caption>{tb.caption}</caption>
            <thead>
              <tr>
                {(tb.columns ?? []).map((column, i) => (
                  <th scope="col" key={i}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tb.rows.map((row, i) => (
                <tr key={i}>
                  {(row.cells ?? []).map((cell, j) => (
                    <td key={j}><span className="ss-cell-text">{inline(cell)}</span></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {src ? (
          <p className="ss-source">
            {checked ? (
              <>{t.checkedLabel} <time dateTime={checked}>{checked}</time> · </>
            ) : null}
            {t.sourceLabel}{" "}
            <a href={src} rel="noopener">
              {new URL(src).host}
            </a>
          </p>
        ) : null}
      </>
    );
  };

  const render = (s: SectionShape) => {
    if (s.id === "how-it-works") {
      return (
        <Section key={s.id} id={s.id} title={s.title} lead={s.body} band>
          <Points
            ordered
            items={(s.steps ?? []).map((step, i) => ({ key: step.id ?? String(i), title: step.title, text: inline(step.body ?? "") }))}
          />
          {renderTable(s.table)}
          <TapeFigure />
          <Cards>{(s.items ?? []).map(card)}</Cards>
        </Section>
      );
    }
    if (s.id === "interval-to-bpm") {
      return (
        <Section key={s.id} id={s.id} title={s.title}>
          {s.body ? <p>{inline(s.body)}</p> : null}
          <GapsFigure />
        </Section>
      );
    }
    if (s.id === "why-steadier") {
      return (
        <Section key={s.id} id={s.id} title={s.title}>
          {s.body ? <p>{inline(s.body)}</p> : null}
          <Points
            items={(s.items ?? []).map((item, i) => ({ key: item.id ?? String(i), title: item.title, text: inline(item.body ?? "") }))}
          />
          <RangeFigure />
        </Section>
      );
    }
    if (s.id === "tempo-reference") {
      return (
        <Section key={s.id} id={s.id} title={s.title} lead={s.body} band>
          {renderTable(table)}
        </Section>
      );
    }
    return (
      <Section key={s.id} id={s.id} title={s.title}>
        {s.body ? <p>{inline(s.body)}</p> : null}
        {renderTable(s.table)}
        {s.items?.length ? <Cards>{s.items.map(card)}</Cards> : null}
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
        {sections.filter((s) => s.id !== closing?.id).map(render)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={faq.map((entry, i) => ({ key: String(i), question: entry.question, answer: entry.answer }))} />
          </Section>
        ) : null}
        {closing ? (
          <Closing
            id={closing.id}
            title={closing.title}
            line={closing.body ?? ""}
            action={<a className="ss-primary" href="#tool">{t.closingAction}</a>}
          />
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
