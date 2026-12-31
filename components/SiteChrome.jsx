"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { BrandLockup } from "./Brand";
import { ThemeSelector } from "./Client";
import { fillTemplate } from "../lib/format";

// Header navigation is admin-managed content (Admin → Site Content →
// Navigation & Footer): `main` items render in order, `teaching` items form
// the dropdown. Labels/order/visibility all come from the saved document.
export function SiteHeader({
  shortName,
  defaultTheme,
  navigationItems = [],
  teachingLabel = "Teaching",
  profileName = "",
  headerCopy = {},
}) {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const isCurrent = (href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const visible = (navigationItems || []).filter((n) => n?.href && n?.label && n.visibility !== "hidden");
  const mainItems = visible.filter((n) => n.group === "main");
  const teachingItems = visible.filter((n) => n.group === "teaching");
  const teachingCurrent = teachingItems.some((n) => isCurrent(n.href));
  const wordmark = String(profileName || shortName || "").trim().split(/\s+/).filter(Boolean).pop()?.toUpperCase() || "RAHMANI";
  const brandAria = fillTemplate(headerCopy.brandAriaTemplate || "", { name: profileName || shortName || "" }) || undefined;
  const close = () => setOpen(false);

  return (
    <header className="site">
      <nav className="site-nav" aria-label={headerCopy.mainNavLabel || "Main"}>
        <a className="brand" href="/" aria-label={brandAria}>
          <BrandLockup wordmark={wordmark} sub={profileName} />
        </a>
        <button
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="site-nav-links"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? headerCopy.menuCloseLabel || "Close" : headerCopy.menuOpenLabel || "Menu"}
        </button>
        <div id="site-nav-links" className={`nav-links${open ? " open" : ""}`}>
          {mainItems.filter((n) => n.href !== "/contact").map((n) => (
            <a key={n.id || n.href} href={n.href} {...(isCurrent(n.href) ? { "aria-current": "page" } : {})} onClick={close}>
              {n.label}
            </a>
          ))}
          {teachingItems.length > 0 && (
            <div className="nav-dd">
              <button
                type="button"
                className="nav-dd-btn"
                aria-haspopup="true"
                {...(teachingCurrent ? { "aria-current": "page" } : {})}
              >
                {teachingLabel} <span aria-hidden="true">▾</span>
              </button>
              <div className="nav-dd-menu">
                {teachingItems.map((n) => (
                  <a key={n.id || n.href} href={n.href} {...(isCurrent(n.href) ? { "aria-current": "page" } : {})} onClick={close}>
                    {n.label}
                  </a>
                ))}
              </div>
            </div>
          )}
          {mainItems.filter((n) => n.href === "/contact").map((n) => (
            <a key={n.id || n.href} href={n.href} {...(isCurrent(n.href) ? { "aria-current": "page" } : {})} onClick={close}>
              {n.label}
            </a>
          ))}
        </div>
        <ThemeSelector defaultTheme={defaultTheme} />
      </nav>
    </header>
  );
}
