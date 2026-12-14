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
    toolEntry?: string;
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
          {c.toolEntry && <p className="note tool-entry"><Copy text={c.toolEntry} /></p>}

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
              {s.id === "example-table" && (
                <figure className="table-fig">
                  <table>
                    <caption>A 12-track playlist, read in one batch run</caption>
                    <thead>
                      <tr><th scope="col">Track</th><th scope="col">BPM</th><th scope="col">Half time</th><th scope="col">Double time</th></tr>
                    </thead>
                    <tbody>
                      <tr><th scope="row">Night Drive (original mix)</th><td>124</td><td>62</td><td>248</td></tr>
                      <tr><th scope="row">Golden Hour</th><td>96</td><td>48</td><td>192</td></tr>
                      <tr><th scope="row">Basement Tape</th><td>88</td><td>44</td><td>176</td></tr>
                      <tr><th scope="row">Wire &amp; Static</th><td>128</td><td>64</td><td>256</td></tr>
                      <tr><th scope="row">Slow Tide</th><td>72</td><td>36</td><td>144</td></tr>
                      <tr><th scope="row">Marble Hall</th><td>120</td><td>60</td><td>240</td></tr>
                      <tr><th scope="row">Runner's High</th><td>174</td><td>87</td><td>348</td></tr>
                      <tr><th scope="row">Paper Lanterns</th><td>104</td><td>52</td><td>208</td></tr>
                      <tr><th scope="row">Cold Open</th><td>140</td><td>70</td><td>280</td></tr>
                      <tr><th scope="row">Sunday Parser</th><td>92</td><td>46</td><td>184</td></tr>
                      <tr><th scope="row">Two Left Feet</th><td>110</td><td>55</td><td>220</td></tr>
                      <tr><th scope="row">Last Bus Home</th><td>134</td><td>67</td><td>268</td></tr>
                    </tbody>
                  </table>
                  <figcaption>Row 7 is the classic case: a drum &amp; bass groove most detectors report at half its pulse — both numbers describe the same recording.</figcaption>
                </figure>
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
