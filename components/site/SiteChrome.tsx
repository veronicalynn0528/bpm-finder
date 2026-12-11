"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { SiteConfig } from "@/lib/site-config";

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
      <g fill="#F2B441">
        <rect x="8" y="26" width="6" height="12" rx="3" />
        <rect x="18" y="18" width="6" height="28" rx="3" />
        <rect x="28" y="10" width="6" height="44" rx="3" />
        <rect x="38" y="18" width="6" height="28" rx="3" />
        <rect x="48" y="26" width="6" height="12" rx="3" />
      </g>
    </svg>
  );
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const hookPath = usePathname();
  const pathname = currentPath ?? hookPath;
  const [open, setOpen] = useState(false);
  const nav = (config.nav ?? []).filter((l) => l.href !== "/");
  return (
    <header className="site">
      <a href="#main" className="skip-link">Skip to content</a>
      <div className="wrap">
        <Link className="brand" href="/">
          {config.brandLogo ? (
            <img className="brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
          ) : (
            <BrandMark />
          )}
          BPM Finder
        </Link>
        <nav className="main" aria-label="Main">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>
            BPM Finder
          </Link>
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? (
              <path d="M5 5l14 14M19 5L5 19" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>
      {open ? (
        <nav className="menu-drawer" id="site-menu" aria-label="Menu">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined} onClick={() => setOpen(false)}>
            BPM Finder
          </Link>
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <footer className="site">
      <div className="wrap">
        <div className="cols">
          {(config.footerGroups ?? []).map((g) => (
            <div key={g.title}>
              <strong>{g.title}</strong>
              {g.links.map((l) => (
                <Link key={l.href} href={l.href}>
                  {l.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
        {config.footerNote ? <p className="note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}
