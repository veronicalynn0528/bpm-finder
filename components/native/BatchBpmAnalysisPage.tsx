import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";

type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
  table?: string;
};

export default function BatchBpmAnalysisPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
  const c = content as {
    h1: string;
    heroText: string;
    tryText?: string;
    lastUpdated?: string;
    ctas?: { label: string; href: string; primary?: boolean }[];
    sections?: Section[];
    faq?: { question: string; answer: string }[];
  };
  const sections = c.sections ?? [];
  const anchorAlias: Record<string, string> = {
    "batch-entry": "what-it-is",
    "run-a-batch": "how-it-works-here",
    "csv-export": "export",
    "accuracy": "privacy",
  };

  return (
    <>
      <SiteHeader config={config as never} />
      <main id="main" className="doc">
        <div className="wrap">
          <h1>{c.h1}</h1>
          {c.lastUpdated && (
            <p className="updated">
              Last updated <time dateTime={c.lastUpdated}>{c.lastUpdated}</time>
            </p>
          )}
          <p className="section-lede"><Copy text={c.heroText} /></p>

          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="doc-body">
              {anchorAlias[s.id] && <span id={anchorAlias[s.id]} aria-hidden="true" />}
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
              {s.table === "playlist" && (
                <figure className="table-fig">
                  <table>
                    <caption>An illustrative 12-song warm-up set as a finished batch shows it</caption>
                    <thead>
                      <tr><th scope="col">Track</th><th scope="col">BPM</th><th scope="col">Half</th><th scope="col">Double</th></tr>
                    </thead>
                    <tbody>
                      <tr><th scope="row">Night Drive (Intro)</th><td>98</td><td>49</td><td>196</td></tr>
                      <tr><th scope="row">Glass Houses</th><td>124</td><td>62</td><td>248</td></tr>
                      <tr><th scope="row">Paper Lanterns</th><td>126</td><td>63</td><td>252</td></tr>
                      <tr><th scope="row">Slow Tide</th><td>92</td><td>46</td><td>184</td></tr>
                      <tr><th scope="row">Basementtenant</th><td>128</td><td>64</td><td>256</td></tr>
                      <tr><th scope="row">Copper Line</th><td>122</td><td>61</td><td>244</td></tr>
                      <tr><th scope="row">Midnight Transit</th><td>174</td><td>87</td><td>348</td></tr>
                      <tr><th scope="row">Static Bloom</th><td>110</td><td>55</td><td>220</td></tr>
                      <tr><th scope="row">Harbor Lights</th><td>104</td><td>52</td><td>208</td></tr>
                      <tr><th scope="row">Kettle Drum</th><td>140</td><td>70</td><td>280</td></tr>
                      <tr><th scope="row">Rewind Season</th><td>118</td><td>59</td><td>236</td></tr>
                      <tr><th scope="row">Last Train Out</th><td>96</td><td>48</td><td>192</td></tr>
                    </tbody>
                  </table>
                </figure>
              )}
              {s.table === "columns" && (
                <figure className="table-fig">
                  <table>
                    <caption>CSV columns, one row per track</caption>
                    <thead>
                      <tr><th scope="col">Column</th><th scope="col">What it holds</th></tr>
                    </thead>
                    <tbody>
                      <tr><th scope="row">file</th><td>The track's file name or pasted-list line, as it entered the queue</td></tr>
                      <tr><th scope="row">bpm</th><td>The detected tempo — the number the engine is most confident in</td></tr>
                      <tr><th scope="row">bpm_half</th><td>The same pulse read at half speed, for half-time grooves</td></tr>
                      <tr><th scope="row">bpm_double</th><td>The same pulse read at double speed</td></tr>
                      <tr><th scope="row">confidence</th><td>How strongly the beat repeated — low values deserve a listen</td></tr>
                    </tbody>
                  </table>
                </figure>
              )}
              {s.table === "sort-check" && (
                <figure className="table-fig">
                  <table>
                    <caption>A sorted excerpt, with what a quick scan of each row raises</caption>
                    <thead>
                      <tr><th scope="col">Track</th><th scope="col">BPM</th><th scope="col">Confidence</th><th scope="col">What the scan flags</th></tr>
                    </thead>
                    <tbody>
                      <tr><th scope="row">Ambient Drift</th><td>62</td><td>0.41</td><td>Outside the 70–180 range, low confidence — check first</td></tr>
                      <tr><th scope="row">Slow Tide</th><td>92</td><td>0.88</td><td>In range, steady pulse — nothing to question</td></tr>
                      <tr><th scope="row">Night Drive (Intro)</th><td>98</td><td>0.85</td><td>In range, steady pulse — nothing to question</td></tr>
                      <tr><th scope="row">Harbor Lights</th><td>104</td><td>0.79</td><td>In range, steady pulse — nothing to question</td></tr>
                      <tr><th scope="row">Glass Houses</th><td>124</td><td>0.91</td><td>In range, steady pulse — nothing to question</td></tr>
                      <tr><th scope="row">Kettle Drum</th><td>140</td><td>0.83</td><td>In range, steady pulse — nothing to question</td></tr>
                      <tr><th scope="row">Midnight Transit</th><td>174</td><td>0.87</td><td>Top of the cluster, but in range — plausible</td></tr>
                      <tr><th scope="row">Field Recording 03</th><td>201</td><td>0.34</td><td>Outside the range and low confidence — check first</td></tr>
                    </tbody>
                  </table>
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
              <h2 id="try-title">Batch detection on this site</h2>
              {c.tryText && <p className="note start-note"><Copy text={c.tryText} /></p>}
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
