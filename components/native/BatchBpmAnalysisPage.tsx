import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";

type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
};

export default function BatchBpmAnalysisPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
  const c = content as {
    h1: string;
    heroText: string;
    ctas?: { label: string; href: string; primary?: boolean }[];
    sections?: Section[];
    faq?: { question: string; answer: string }[];
  };
  const sections = c.sections ?? [];

  return (
    <>
      <SiteHeader config={config as never} />
      <main id="main" className="doc">
        <div className="wrap">
          <h1>{c.h1}</h1>
          <p className="section-lede"><Copy text={c.heroText} /></p>

          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="doc-body">
              <h2 id={`${s.id}-title`}>{s.title}</h2>
              <p className="section-lede"><Copy text={s.body} /></p>
              {s.items && s.items.length > 0 && (
                <div className="points-grid">
                  {s.items.map((it) => (
                    <div className="point-card" key={it.title}>
                      <h3>{it.title}</h3>
                      <p><Copy text={it.body} /></p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}

          <section id="faq" aria-labelledby="faq-title" className="doc-body faq">
            <h2 id="faq-title">Batch BPM analysis FAQ</h2>
            <div>
              {(c.faq ?? []).map((q) => (
                <details key={q.question}>
                  <summary>{q.question}</summary>
                  <p><Copy text={q.answer} /></p>
                </details>
              ))}
            </div>
          </section>

          <section id="try" aria-labelledby="try-title" className="doc-body">
            <div className="start">
              <h2 id="try-title">Find your first BPM</h2>
              <div className="start-ctas">
                {(c.ctas ?? []).map((cta) => (
                  <a key={cta.label} href={cta.href} className={cta.primary ? "btn-primary" : "btn-quiet"}>
                    {cta.label}
                  </a>
                ))}
              </div>
            </div>
          </section>
          <p className="note">
            Working through single tracks one at a time? Read <a href="/how-to-find-the-bpm-of-a-song/">how to find the BPM of a song</a> — the three methods, step by step.
          </p>
        </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
