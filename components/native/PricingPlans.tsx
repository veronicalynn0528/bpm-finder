"use client";

import { useState } from "react";

export type Plan = {
  tier: string;
  name: string;
  price: string;
  priceNote: string;
  bullets: string[];
  cta: { label: string; href: string; product: string; primary?: boolean };
  recommended?: boolean;
};

/** The plan cards with a monthly/annual toggle. Both billing periods stay in the HTML; the toggle only shows one. */
export function PricingPlans({ free, monthly, annual }: { free: Plan; monthly: Plan; annual: Plan }) {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const paid = billing === "monthly" ? monthly : annual;
  const other = billing === "monthly" ? annual : monthly;
  return (
    <div>
      <div className="billing-toggle" role="group" aria-label="Billing period">
        <button
          type="button"
          className={billing === "monthly" ? "toggle-btn on" : "toggle-btn"}
          aria-pressed={billing === "monthly"}
          onClick={() => setBilling("monthly")}
        >
          Monthly
        </button>
        <button
          type="button"
          className={billing === "yearly" ? "toggle-btn on" : "toggle-btn"}
          aria-pressed={billing === "yearly"}
          onClick={() => setBilling("yearly")}
        >
          Yearly <span className="toggle-note">save 18%</span>
        </button>
      </div>
      <div className="plans">
        <article className="plan-card">
          <h3>{free.name}</h3>
          <p className="plan-price">{free.price}</p>
          <p className="plan-note">{free.priceNote}</p>
          <ul>
            {free.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <a className="btn-quiet" href={free.cta.href}>
            {free.cta.label}
          </a>
        </article>
        <article className={paid.recommended ? "plan-card featured" : "plan-card"} data-plan={paid.tier}>
          <h3>{paid.name}</h3>
          <p className="plan-price">{paid.price}</p>
          <p className="plan-note">{paid.priceNote}</p>
          <ul>
            {paid.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <span className="btn-primary" aria-disabled="true">
            {paid.cta.label}
          </span>
          <p className="plan-note">Pro is not on sale yet — coming soon.</p>
          {/* The other billing period stays in the HTML for crawlers and no-JS visitors. */}
          <div hidden data-plan={other.tier}>
            <p className="plan-price">{other.price}</p>
            <p className="plan-note">{other.priceNote}</p>
          </div>
        </article>
      </div>
    </div>
  );
}
