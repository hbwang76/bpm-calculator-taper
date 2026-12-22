// /pricing/ — the page answers one question: does this site cost anything?
// The page opens with a large $0, then shows what the tool gives away, the
// plans the pricing contract names (Free $0, Ad-Free Pass $1/year marked
// Coming soon — free-first launch, so no buy button and no checkout control
// on either card), why a browser-run calculation can stay free, what to do if
// something looks wrong, and the short version. The table's checked date is
// stated once beside the table. The page ends with the way back to the tool.
// Every word the code writes comes from lib/ui-strings.ts.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { Faq, Section, inline } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type Item = { id?: string; title?: string; body?: string };
type TableShape = {
  caption?: string;
  columns?: string[];
  lastCheckedAt?: string;
  rows?: Array<{ cells?: string[] }>;
};
type TierShape = {
  name?: string;
  price?: string;
  period?: string;
  status?: string;
  comingSoon?: boolean;
  includes?: string[];
};
type SectionShape = {
  id: string;
  title?: string;
  body?: string;
  items?: Item[];
  tiers?: TierShape[];
  table?: TableShape;
};
type FaqShape = { question: string; answer: string };
type Props = { content: PageContent; config: SiteConfig; route: Route };

// The prose already names two pages in words; link those exact words so a
// visitor can follow them without the copy changing.
const linked = (text: string) =>
  inline(
    text
      .replace("the refund policy", "[the refund policy](/refund/)")
      .replace("the contact page", "[the contact page](/contact/)")
  );

export default function PricingPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const sections = (content.sections ?? []) as unknown as SectionShape[];
  const faq = (content as unknown as { faq?: FaqShape[] }).faq ?? [];
  const ctas =
    (content as unknown as { ctas?: Array<{ label?: string; href?: string }> }).ctas ?? [];
  const primaryCta = ctas[0];

  const renderSection = (s: SectionShape, i: number) => {
    const isWhatYouGet = s.id === "what-you-get";
    return (
      <Section key={s.id ?? i} id={s.id} title={s.title}>
        {isWhatYouGet ? (
          <p className="ss-price-big">
            <span className="ss-price-figure">{t.priceFree}</span>
            <span className="ss-price-period">{t.periodFree}</span>
          </p>
        ) : null}
        {s.body ? <p>{linked(s.body)}</p> : null}
        {s.tiers?.length ? (
          <div className="ss-plans">
            {s.tiers.map((tier) => (
              <div
                className={tier.comingSoon ? "ss-plan ss-plan-soon" : "ss-plan"}
                key={tier.name}
              >
                <h3>{tier.name}</h3>
                <p className="ss-price-big">
                  <span className="ss-price-figure">{tier.price}</span>{" "}
                  <span className="ss-price-period">{tier.period}</span>
                </p>
                {tier.status ? <p className="ss-plan-status">{tier.status}</p> : null}
                {tier.includes?.length ? (
                  <ul>
                    {tier.includes.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        {s.table ? (
          <>
            <div className="ss-scroll">
              <table>
                {s.table.caption ? <caption>{s.table.caption}</caption> : null}
                {s.table.columns?.length ? (
                  <thead>
                    <tr>
                      {s.table.columns.map((column) => (
                        <th key={column} scope="col">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                ) : null}
                <tbody>
                  {(s.table.rows ?? []).map((row, r) => (
                    <tr key={r}>
                      {(row.cells ?? []).map((cell, c) => (
                        <td key={c}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {s.table.lastCheckedAt ? (
              <p className="ss-source">
                {t.tableChecked}{" "}
                <time dateTime={s.table.lastCheckedAt}>{s.table.lastCheckedAt}</time>
              </p>
            ) : null}
          </>
        ) : null}
        {s.items?.length ? (
          <div className="cards">
            {s.items.map((item) => (
              <div className="card" key={item.id ?? item.title}>
                <h3>{item.title}</h3>
                <p>{inline(item.body ?? "")}</p>
              </div>
            ))}
          </div>
        ) : null}
      </Section>
    );
  };

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
          {primaryCta?.label && primaryCta.href ? (
            <p className="ss-hero-cta">
              <a className="ss-primary" href={primaryCta.href}>
                {primaryCta.label}
              </a>
            </p>
          ) : null}
        </section>
        {sections.map(renderSection)}
        {faq.length ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq
              items={faq.map((entry, i) => ({
                key: String(i),
                question: entry.question,
                answer: linked(entry.answer),
              }))}
            />
          </Section>
        ) : null}
        <Section id="start-tapping" band className="ss-closing">
          <div className="ss-closing-action">
            <a className="ss-primary" href="/">
              {t.closingTapping}
            </a>
          </div>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
