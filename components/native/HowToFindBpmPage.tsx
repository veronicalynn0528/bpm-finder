import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import Link from "next/link";
import { Copy } from "./Copy";

type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
};

export default function HowToFindBpmPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
  const c = content as {
    h1: string;
    heroText: string;
    ctas?: { label: string; href: string; primary?: boolean }[];
    sections?: Section[];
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
              Every method on this page ends at the same reading — verify it the way the{" "}
              <Link href="/accuracy/">accuracy page</Link> describes before you commit a grid to it. No file to hand?{" "}
              <Link href="/tap-bpm/">Tap the tempo on the Tap BPM page</Link> instead.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
