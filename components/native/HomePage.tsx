import BpmKeyDetector from "./BpmKeyDetector";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";

type Item = { title: string; body: string };
type Step = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body: string;
  items?: Item[];
  steps?: Step[];
  table?: {
    caption: string;
    columns: string[];
    rows: { cells: string[] }[];
    lastCheckedAt?: string;
  };
};

export default function HomePage({ content, config }: { content: any; config: any }) {
  const t = uiStringsFor(config.language || "en");
  const sections: Section[] = content.sections ?? [];
  const how = sections.find((s) => s.id === "how-it-works");
  const tool = sections.find((s) => s.id === "tool");
  const faq = sections.find((s) => s.id === "faq");
  const start = sections.find((s) => s.id === "start");

  return (
    <>
      <a href="#tool" className="skip-link">{t.skipToTool}</a>
      <SiteHeader config={config} />
      <main id="main">
        <section className="hero wrap" id="tool">
          <h1>BPM Finder — find the BPM and key of any song in your browser</h1>
          <BpmKeyDetector strings={t} />
          <p className="lede">Drop in a song and read its BPM, key and Camelot value in seconds — the file never leaves your device.</p>
          {content.lastUpdated && (
            <p className="updated">
              Last updated <time dateTime={content.lastUpdated}>{content.lastUpdated}</time>
            </p>
          )}
        </section>

        {tool && (
          <section className="section wrap" id="what-you-get">
            <h2>{tool.title}</h2>
            <div className="two">
              <div>
                <p className="section-lede"><Copy text={tool.body} /></p>
              </div>
              <figure className="table-fig">
                <div className="demo-readout" role="img" aria-label="Example of a finished reading">
                  <span className="cell"><span className="num">124</span><span className="lbl">BPM</span></span>
                  <span className="cell"><span className="num">F minor</span><span className="lbl">Key</span></span>
                  <span className="cell"><span className="num">4A</span><span className="lbl">Camelot</span></span>
                </div>
                <figcaption>A finished reading looks like this — BPM, key and Camelot value, plus the half-time and double-time equivalents.</figcaption>
              </figure>
            </div>
            <div className="points-grid">
              {(tool.items ?? []).map((it) => (
                <div className="point-card" key={it.title}>
                  <h3>{it.title}</h3>
                  <p><Copy text={it.body} /></p>
                </div>
              ))}
            </div>
          </section>
        )}

        {how && (
          <section className="section wrap" id="how-it-works">
            <h2>{how.title}</h2>
            <div className="two">
              <div>
                <p className="section-lede"><Copy text={how.body} /></p>
                <ol className="steps">
                  {(how.steps ?? []).map((st) => (
                    <li key={st.title}>
                      <h3>{st.title}</h3>
                      <p><Copy text={st.body} /></p>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="side-stack">
                <img src="/images/beat-pulse.png" alt="Abstract visualisation of a beat pulse: amber bars rising over a petrol background" className="beat-art" width={1200} height={750} loading="lazy" />
                {(how.items ?? []).map((it) => (
                  <div className="point-card" key={it.title}>
                    <h3>{it.title}</h3>
                    <p><Copy text={it.body} /></p>
                  </div>
                ))}
              </div>
            </div>
            {how.table && (
              <figure className="table-fig">
                <table>
                  <caption>{how.table.caption}</caption>
                  <thead>
                    <tr>{how.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {how.table.rows.map((r, i) => (
                      <tr key={i}>{r.cells.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
                    ))}
                  </tbody>
                </table>
                {how.table.lastCheckedAt && (
                  <figcaption>
                    Checked <time dateTime={how.table.lastCheckedAt}>{how.table.lastCheckedAt}</time>
                  </figcaption>
                )}
              </figure>
            )}
          </section>
        )}

        <div className="wrap section" id="pipeline">
          <p className="note start-note">
            Want to know how the number is measured, and when to double-check it? Read <a href="/accuracy/">BPM detection accuracy: how it works and when to double-check</a>.
          </p>
          <div className="pipeline">
            <span className="stage"><b>1</b>Drop in audio</span>
            <span className="stage"><b>2</b>Decoded in your browser</span>
            <span className="stage"><b>3</b>Beats and pitch analysed</span>
            <span className="stage"><b>4</b>BPM, key &amp; Camelot</span>
          </div>
        </div>

        {faq && (
          <section className="section wrap faq" id="faq">
            <h2>{faq.title}</h2>
            <p className="section-lede"><Copy text={faq.body} /></p>
            <div>
              {(content.faq ?? []).map((q: { question: string; answer: string }) => (
                <details key={q.question}>
                  <summary>{q.question}</summary>
                  <p><Copy text={q.answer} /></p>
                </details>
              ))}
            </div>
          </section>
        )}

        {start && (
          <section className="section wrap" id="start">
            <div className="start">
              <h2>{start.title}</h2>
              <div className="start-ctas">
                {(content.ctas ?? []).map((c: any) => (
                  <a key={c.label} href={c.href} className={c.primary ? "btn-primary" : "btn-quiet"}>
                    {c.label}
                  </a>
                ))}
              </div>
            </div>
            <p className="note start-note"><Copy text={start.body} /></p>
          </section>
        )}

      </main>
      <SiteFooter config={config} />
    </>
  );
}
