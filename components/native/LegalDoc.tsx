import Link from "next/link";
import type { ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { Copy } from "./Copy";

type Item = { title: string; body: string };
type Section = { id: string; title: string; body: string; items?: Item[] };
type LegalContent = {
  title: string;
  description: string;
  h1: string;
  heroText: string;
  sections?: Section[];
  faq?: { question: string; answer: string }[];
  schema?: unknown;
};

/** Render the approved body text, turning [label](/href/) into in-site links. */
export function RichBody({ text }: { text: string }) {
  const parts = text.split(/\[([^\]]+)\]\(([^)]+)\)/g);
  const out: ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    out.push(<span key={`t${i}`}>{parts[i]}</span>);
    if (parts[i + 1] !== undefined) {
      out.push(
        <Link key={`l${i}`} href={parts[i + 2]}>
          {parts[i + 1]}
        </Link>
      );
    }
  }
  return <p>{out}</p>;
}

export function LegalDoc({ content, config }: { content: LegalContent; config: Record<string, unknown> }) {
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <SiteHeader config={config as never} />
      <main id="main" className="doc">
        <div className="wrap">
          <h1>{content.h1}</h1>
          <p className="section-lede"><Copy text={content.heroText} /></p>
          <div className="doc-body">
            {(content.sections ?? []).map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
                <h2 id={`${s.id}-title`}>{s.title}</h2>
                <RichBody text={s.body} />
                {(s.items ?? []).map((it) => (
                  <div className="doc-item" key={it.title}>
                    <h3>{it.title}</h3>
                    <RichBody text={it.body} />
                  </div>
                ))}
              </section>
            ))}
            {(content.faq ?? []).length > 0 && (
              <section id="faq" aria-labelledby="faq-title" className="faq">
                <h2 id="faq-title">Questions</h2>
                <div>
                  {(content.faq ?? []).map((q) => (
                    <details key={q.question}>
                      <summary>{q.question}</summary>
                      <p><Copy text={q.answer} /></p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
            </div>
      </main>
      <SiteFooter config={config as never} />
    </>
  );
}
