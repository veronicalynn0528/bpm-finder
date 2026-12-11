"use client";
// The site's own funnel recording, wired into the shared analytics pipeline
// (lib/shipsite-events.ts track(): the same in-page record and /api/_site/events
// route the measurement kit uses). SiteEvents (platform-owned) reports
// page_view, task_start/complete/error and export already; this adds the
// growth funnel's own names so the funnel reads real counts:
//   - export_attempt  on a press of a CSV/export control (a[download] or
//     anything marked data-shipsite-export, today's and any later page's);
//   - price_click     on a press of a pricing or upgrade control (a link into
//     /pricing, or anything marked data-shipsite-price, e.g. the billing
//     toggle on the pricing page).
// The analysis tool's tool_used / result_received / processing_failed are
// reported by the tool itself (components/native/BpmKeyDetector.tsx), on the
// same shared code path every page that runs the analysis uses.
import { useEffect } from "react";
import { track } from "../lib/shipsite-events";

function watch(): void {
  const w = window as any;
  if (w.__siteFunnelEvents) return;
  w.__siteFunnelEvents = true;
  document.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    if (!target?.closest) return;
    if (target.closest("[data-shipsite-export], a[download]")) {
      const format = target.closest("[data-shipsite-export]")?.getAttribute("data-shipsite-export") || "";
      track("export_attempt", /^[a-z0-9][a-z0-9_.-]{0,19}$/i.test(format) ? { format } : {});
      return;
    }
    if (target.closest('a[href*="pricing"], [data-shipsite-price]')) {
      track("price_click", {});
    }
  }, true);
}

export function FunnelEvents() {
  useEffect(() => { watch(); }, []);
  return null;
}
