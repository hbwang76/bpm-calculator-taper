// /pricing/ — a conventional, scannable pricing page: the two plans side by
// side, the one table that separates them, the questions below. The Ad-Free
// Pass is $1 a year, paid once, never auto-renewed. Payments are not connected
// (the pricing contract has publicSalesAllowed=false), so the pass card states
// that where a buy control would sit — no checkout is shown until payments
// exist, and no page links to the raw /api/pay endpoints. Sections render in
// content/pricing.json's array order.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { Faq, inline, PlanCard, Plans, Section } from "../Layout";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";

type PlanItem = { id?: string; title?: string; body?: string };
type TableRow = { cells?: string[] };
type SectionShape = {
  id?: string;
  title?: string;
  body?: string;
  items?: PlanItem[];
  table?: { caption?: string; columns?: string[]; rows?: TableRow[]; lastCheckedAt?: string };
};
type Props = { content: PageContent; config: SiteConfig; route: Route };

export default function PricingPage({ content, config, route }: Props) {
  const t = uiStringsFor(config.language);
  const primaryCta = content.ctas?.find((cta) => cta.primary) ?? content.ctas?.[0];
  const sections = content.sections as unknown as SectionShape[];
  const hasFaqSection = sections.some((s) => s.id === "faq");
  return (
    <>
      <SiteHeader config={config} path={route.path} />
      <main id="main" className="wrap">
        <section className="ss-page-hero">
          <h1>{content.h1 ?? content.title}</h1>
          {content.heroText ? <p>{inline(content.heroText)}</p> : null}
        </section>
        {sections.map((section, i) => {
          if (section.id === "plans" && Array.isArray(section.items) && section.items.length >= 2) {
            const [free, pass] = section.items;
            return (
              <Section key={section.id ?? i} id={section.id} title={section.title} lead={section.body}>
                <Plans>
                  <PlanCard
                    name={free.title}
                    price={t.priceFree}
                    period={t.periodFree}
                    action={
                      primaryCta ? (
                        <a className="ss-secondary" href={primaryCta.href ?? "/"}>
                          {primaryCta.label}
                        </a>
                      ) : undefined
                    }
                  >
                    <p>{inline(free.body ?? "")}</p>
                  </PlanCard>
                  <PlanCard name={pass.title} price={t.pricePass} period={t.periodPass} terms={t.termsPass} featured action={<p className="ss-plan-note">{t.passPending}</p>}>
                    <p>{inline(pass.body ?? "")}</p>
                  </PlanCard>
                </Plans>
              </Section>
            );
          }
          if (section.table) {
            const table = section.table;
            return (
              <Section key={section.id ?? i} id={section.id} title={section.title} lead={section.body}>
                <div className="ss-scroll">
                  <table>
                    {table.caption ? <caption>{table.caption}</caption> : null}
                    <thead>
                      <tr>
                        {(table.columns ?? []).map((c) => (
                          <th key={c} scope="col">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(table.rows ?? []).map((row, r) => (
                        <tr key={r}>
                          {(row.cells ?? []).map((cell, c) =>
                            c === 0 ? (
                              <th key={c} scope="row">
                                {cell}
                              </th>
                            ) : (
                              <td key={c}>{cell}</td>
                            )
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {table.lastCheckedAt ? (
                  <p className="ss-source">
                    {t.tableChecked} <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                  </p>
                ) : null}
              </Section>
            );
          }
          if (section.id === "faq") {
            return Array.isArray(content.faq) && content.faq.length > 0 ? (
              <Section key={section.id ?? i} id={section.id} title={section.title ?? t.faqTitle}>
                <Faq items={content.faq} />
              </Section>
            ) : null;
          }
          return (
            <Section key={section.id ?? i} id={section.id} title={section.title} lead={section.body}>
              {Array.isArray(section.items) && section.items.length > 0
                ? section.items.map((item, k) => <p key={item.id ?? k}>{inline(item.body ?? "")}</p>)
                : null}
            </Section>
          );
        })}
        {!hasFaqSection && Array.isArray(content.faq) && content.faq.length > 0 ? (
          <Section id="faq" title={t.faqTitle}>
            <Faq items={content.faq} />
          </Section>
        ) : null}
        <p className="ss-quiet-back">
          <a href="/">{primaryCta?.label ?? t.backToTool}</a>
        </p>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
