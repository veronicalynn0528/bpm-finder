"use client";
// Hardens first-document delivery: nothing the measurement/funnel kit does may
// run before the document is interactive (QA: site-outcome:unreachable — a
// navigation timeout before the document). The event components mount only
// after first paint, on an idle callback (with a bounded fallback timer), so
// hydration itself does no kit work; the kit's watchers install afterwards.
import { useEffect, useState } from "react";
import { SiteEvents } from "./SiteEvents";
import { FunnelEvents } from "./FunnelEvents";

export function DeferredEvents() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const start = () => setReady(true);
    const w = window as any;
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(start, { timeout: 2000 });
      return () => {
        if (typeof w.cancelIdleCallback === "function") w.cancelIdleCallback(id);
      };
    }
    const t = window.setTimeout(start, 200);
    return () => window.clearTimeout(t);
  }, []);
  return ready ? (
    <>
      <SiteEvents />
      <FunnelEvents />
    </>
  ) : null;
}
