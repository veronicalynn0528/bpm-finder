import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";
import TapPad from "./TapPad";

type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
};

export default function TapBpmPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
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
              {s.id === "tap-tool" && <TapPad />}
              {s.id === "start-tapping" && (
                <div className="start-ctas">
                  <a href="#tap-tool" className="btn-primary">Tap the pad above</a>
                </div>
              )}
            </section>
          ))}

          <section id="faq" aria-labelledby="faq-title" className="doc-body faq">
            <h2 id="faq-title">Tap BPM FAQ</h2>
            <div>
              {(c.faq ?? []).map((q) => (
                <details key={q.question}>
                  <summary>{q.question}</summary>
                  <p><Copy text={q.answer} /></p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
