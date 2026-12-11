import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";
import { ContactForm } from "./ContactForm";
import { RichBody } from "./LegalDoc";

type Item = { title: string; body: string };
type Section = { id: string; title: string; body: string; items?: Item[] };

export default function ContactPage({ content, config }: { content: Record<string, unknown>; config: Record<string, unknown> }) {
  const c = content as {
    h1: string;
    heroText: string;
    lastUpdated?: string;
    sections?: Section[];
    schema?: unknown;
  };
  const sections = c.sections ?? [];
  const whatToWrite = sections.find((s) => s.id === "what-to-write");
  const whatNot = sections.find((s) => s.id === "what-not");
  const howFast = sections.find((s) => s.id === "how-fast");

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

          <section id="write" aria-labelledby="write-title" className="doc-body contact-grid">
            <div className="contact-side">
              {whatToWrite && (
                <>
                  <h2 id="what-to-write">{whatToWrite.title}</h2>
                  <p className="section-lede">{whatToWrite.body}</p>
                  <div className="items-grid">
                    {(whatToWrite.items ?? []).map((it) => (
                      <div className="point-card" key={it.title}>
                        <h3>{it.title}</h3>
                        <RichBody text={it.body} />
                      </div>
                    ))}
                  </div>
                </>
              )}
              {whatNot && (
                <section id="what-not" aria-labelledby="what-not-title">
                  <h2 id="what-not-title">{whatNot.title}</h2>
                  <RichBody text={whatNot.body} />
                </section>
              )}
              {howFast && (
                <section id="how-fast" aria-labelledby="how-fast-title">
                  <h2 id="how-fast-title">{howFast.title}</h2>
                  <RichBody text={howFast.body} />
                </section>
              )}
            </div>
            <div className="contact-form-col">
              <ContactForm
                labels={{
                  name: "Name",
                  email: "Email",
                  subject: "Subject",
                  message: "Message",
                  send: "Send message",
                  sending: "Sending…",
                }}
              />
            </div>
          </section>

        </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
