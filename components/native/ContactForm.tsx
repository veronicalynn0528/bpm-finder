"use client";

import { useState } from "react";

/** The contact form: posts to the site's Worker, which stores the message and answers in the status line. */
export function ContactForm({ labels }: { labels: { name: string; email: string; subject: string; message: string; send: string; sending: string } }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setStatus(labels.sending);
    try {
      const data = new FormData(form);
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          subject: String(data.get("subject") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        setStatus("Thanks — your message is stored and you will get a reply by email.");
        form.reset();
      } else {
        setStatus(body.error ? `Could not store the message: ${body.error}` : "Could not store the message — please try again.");
      }
    } catch {
      setStatus("Could not reach the server — please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact="" onSubmit={onSubmit}>
      <div className="field-row">
        <label>
          Name
          <input type="text" name="name" autoComplete="name" />
        </label>
        <label>
          Your email <span aria-hidden="true">*</span>
          <input type="email" name="email" required autoComplete="email" />
        </label>
      </div>
      <label>
        Subject
        <select name="subject" defaultValue="A result that looks wrong">
          <option>A result that looks wrong</option>
          <option>A feature that is missing</option>
          <option>A billing question</option>
          <option>A privacy request</option>
          <option>Something else</option>
        </select>
      </label>
      <label>
        Message <span aria-hidden="true">*</span>
        <textarea name="message" required rows={7} />
      </label>
      <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy}>
        {busy ? labels.sending : labels.send}
      </button>
      <p className="form-status" data-shipsite-status="" role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
