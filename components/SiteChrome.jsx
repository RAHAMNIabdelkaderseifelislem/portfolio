"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { BrandLockup } from "./Brand";
import { ThemeSelector } from "./Client";

export const NAV = [
  ["/", "Home"],
  ["/research", "Research"],
  ["/engineering", "Engineering"],
  ["/experience", "Experience"],
  ["/credentials", "Credentials"],
  ["/services", "Services"],
  ["/blog", "Blog"],
  ["/lecturing", "Lecturing"],
  ["/contact", "Contact"],
];

export function SiteHeader({ shortName, defaultTheme }) {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const isCurrent = (href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <header className="site">
      <nav className="site-nav" aria-label="Main">
        <a className="brand" href="/" aria-label="RAHMANI — AbdElKader Seif El Islem Rahmani, home">
          <BrandLockup />
        </a>
        <button
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="site-nav-links"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <div id="site-nav-links" className={`nav-links${open ? " open" : ""}`}>
          {NAV.filter(([href]) => href !== "/contact").map(([href, label]) => (
            <a key={href} href={href} {...(isCurrent(href) ? { "aria-current": "page" } : {})} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
          <div className="nav-dd">
            <button
              type="button"
              className="nav-dd-btn"
              aria-haspopup="true"
              {...(pathname.startsWith("/lecturing") || pathname.startsWith("/course-studio") ? { "aria-current": "page" } : {})}
            >
              Teaching <span aria-hidden="true">▾</span>
            </button>
            <div className="nav-dd-menu">
              <a href="/lecturing" {...(isCurrent("/lecturing") ? { "aria-current": "page" } : {})} onClick={() => setOpen(false)}>Lecturing</a>
              <a href="/course-studio" {...(isCurrent("/course-studio") ? { "aria-current": "page" } : {})} onClick={() => setOpen(false)}>Course Studio</a>
            </div>
          </div>
          <a href="/contact" {...(isCurrent("/contact") ? { "aria-current": "page" } : {})} onClick={() => setOpen(false)}>
            Contact
          </a>
        </div>
        <ThemeSelector defaultTheme={defaultTheme} />
      </nav>
    </header>
  );
}
