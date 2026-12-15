import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import Link from "next/link";
import { Copy } from "./Copy";
import TapRecheck from "./TapRecheck";

type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
};

export default function AccuracyPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
  const c = content as {
    h1: string;
    heroText: string;
    ctas?: { label: string; href: string; primary?: boolean }[];
    sections?: Section[];
    faq?: { question: string; answer: string }[];
    lastUpdated?: string;
  };
  const sections = c.sections ?? [];

  return (
    <>
      <SiteHeader config={config as never} />
      <main id="main" className="doc">
        <div className="wrap">
          <h1>{c.h1}</h1>
          <p className="section-lede"><Copy text={c.heroText} /></p>
          {c.lastUpdated && (
            <p className="updated">
              Last updated <time dateTime={c.lastUpdated}>{c.lastUpdated}</time>
            </p>
          )}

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
              {s.id === "hard-cases" && (
                <figure className="table-fig">
                  <table>
                    <caption>Where detection misreads — and what to do about it</caption>
                    <thead>
                      <tr><th scope="col">Material</th><th scope="col">Why it trips detection</th><th scope="col">What to do</th></tr>
                    </thead>
                    <tbody>
                      <tr><th scope="row">Live recordings</th><td>When a band drifts there is no single tempo; a detected BPM is an average</td><td>Treat it as an average, not a grid</td></tr>
                      <tr><th scope="row">Rubato &amp; tempo maps</th><td>Classical, jazz ballads and drum solos make the tempo deliberately unstable</td><td>Treat any reading as approximate</td></tr>
                      <tr><th scope="row">Ambient &amp; sparse percussion</th><td>Autocorrelation may pick a different interval than the one you'd tap</td><td>Tap along before trusting the number</td></tr>
                    </tbody>
                  </table>
                </figure>
              )}
              {s.id === "verify" && <TapRecheck />}
            </section>
          ))}

          <section id="faq" aria-labelledby="faq-title" className="doc-body faq">
            <h2 id="faq-title">Accuracy FAQ</h2>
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
              <h2 id="try-title">Hear it for yourself</h2>
              <div className="start-ctas">
                {(c.ctas ?? []).map((cta) => (
                  <a key={cta.label} href={cta.href} className={cta.primary ? "btn-primary" : "btn-quiet"}>
                    {cta.label}
                  </a>
                ))}
              </div>
            </div>
            <p className="note start-note">
              Detect a BPM free, no sign-up, in your browser — then use the three-step verdict above to confirm the reading before you trust it. No file to hand?{" "}
              <Link href="/tap-bpm/">Tap the tempo on the Tap BPM page</Link> instead. No file and no track playing?{" "}
              <Link href="/how-to-find-the-bpm-of-a-song/">Learn how to find the BPM of a song</Link> — all three methods, step by step.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
