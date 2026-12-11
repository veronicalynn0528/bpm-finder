import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";
import { PricingPlans, type Plan } from "./PricingPlans";

type TableRow = { cells: string[] };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: { title: string; body: string }[];
  table?: {
    caption: string;
    columns: string[];
    rows: TableRow[];
    lastCheckedAt?: string;
  };
};

const CHECKOUT_BASE = "/api/pay/checkout?plan=";

export default function PricingPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
  const c = content as {
    h1: string;
    heroText: string;
    ctas?: { label: string; href: string; primary?: boolean; action?: string; product?: string }[];
    sections?: Section[];
    faq?: { question: string; answer: string }[];
    schema?: unknown;
  };
  const sections = c.sections ?? [];
  const plans = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const faqSec = sections.find((s) => s.id === "faq");
  const ctaSec = sections.find((s) => s.id === "cta");

  const free: Plan = {
    tier: "free",
    name: "Free",
    price: "$0",
    priceNote: "for the one song in front of you",
    bullets: [
      "Full BPM, key and Camelot result for one file at a time",
      "Decoded and analysed in your own browser with the Web Audio API — no bytes leave your device",
      "Tap tempo and beat-grid readouts included",
    ],
    cta: { label: "Start a free detection", href: "/", product: "", primary: false },  };
  const monthly: Plan = {
    tier: "pro",
    name: "Pro",
    price: "$4.99",
    priceNote: "a month, billed monthly · cancel anytime",
    recommended: true,
    bullets: [
      "Batch analysis of up to 200 files in one run",
      "CSV export so the table drops straight into your DJ software",
      "Up to 50 saved playlists",
      "Same in-browser detection as the free tier",
    ],
    cta: { label: "Subscribe to Pro", href: `${CHECKOUT_BASE}pro`, product: "pro", primary: true },
  };
  const annual: Plan = {
    tier: "pro-annual",
    name: "Pro yearly",
    price: "$4.08",
    priceNote: "a month, billed $49 yearly · save 18% against monthly",
    recommended: true,
    bullets: monthly.bullets,
    cta: { label: "Subscribe to Pro yearly", href: `${CHECKOUT_BASE}pro-annual`, product: "pro-annual", primary: true },
  };

  return (
    <>
      <SiteHeader config={config as never} />
      <main id="main" className="doc">
        <div className="wrap">
          <h1>{c.h1}</h1>
          <p className="section-lede"><Copy text={c.heroText} /></p>

          {plans && (
            <section id="plans" aria-labelledby="plans-title" className="doc-body">
              <h2 id="plans-title">{plans.title}</h2>
              <p className="section-lede"><Copy text={plans.body} /></p>
              <PricingPlans free={free} monthly={monthly} annual={annual} />
            </section>
          )}

          {comparison && (
            <section id="comparison" aria-labelledby="comparison-title" className="doc-body">
              <h2 id="comparison-title">{comparison.title}</h2>
              <p className="section-lede"><Copy text={comparison.body} /></p>
              {comparison.table && (
                <figure className="table-fig">
                  <div className="table-box">
                    <table>
                      <caption>{comparison.table.caption}</caption>
                      <thead>
                        <tr>{comparison.table.columns.map((col) => <th key={col} scope="col">{col}</th>)}</tr>
                      </thead>
                      <tbody>
                        {comparison.table.rows.map((r, i) => (
                          <tr key={i}>
                            {r.cells.map((cell, j) =>
                              j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {comparison.table.lastCheckedAt && (
                    <figcaption>
                      Compared against the live plans on <time dateTime={comparison.table.lastCheckedAt}>{comparison.table.lastCheckedAt}</time>
                    </figcaption>
                  )}
                </figure>
              )}
            </section>
          )}

          {faqSec && (
            <section id="faq" aria-labelledby="faq-title" className="doc-body faq">
              <h2 id="faq-title">{faqSec.title}</h2>
              <p className="section-lede">{faqSec.body}</p>
              <div>
                {(c.faq ?? []).map((q) => (
                  <details key={q.question}>
                    <summary>{q.question}</summary>
                    <p><Copy text={q.answer} /></p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {ctaSec && (
            <section id="cta" aria-labelledby="cta-title" className="doc-body">
              <h2 id="cta-title">{ctaSec.title}</h2>
              <p className="section-lede">{ctaSec.body}</p>
              <div className="start-ctas">
                {(c.ctas ?? []).map((cta) => (
                  <a
                    key={cta.label}
                    href={cta.href}
                    className={cta.primary ? "btn-primary" : "btn-quiet"}
                  >
                    {cta.label}
                  </a>
                ))}
              </div>
            </section>
          )}

            </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
