import { Fragment, useState, type ReactNode } from "react";

export const NAV_ITEMS = [
  { label: "home", href: "/" },
  { label: "portfolio", href: "/portfolio" },
  { label: "log", href: "/posts" },
  { label: "learning", href: "/learning" },
  { label: "stats", href: "/dashboard" },
] as const;

// The standalone reader renders the same bar without Next's router or Chakra.
export function NavigationBar({ link, search }: {
  link: (item: typeof NAV_ITEMS[number]) => ReactNode;
  search: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <nav className="garden-nav" aria-label="Main">
      <button className="garden-search" type="button" onClick={search}>
        [ /search<span> ⌘k</span> ]
      </button>
      <button className="garden-menu" type="button" aria-label="Open Menu"
        aria-expanded={open} aria-controls="garden-links" onClick={() => setOpen(!open)}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            d={open ? "M6 6l12 12M18 6 6 18" : "M3 6h18M9 12h12M5 18h16"} />
        </svg>
      </button>
      <div id="garden-links" onClick={() => setOpen(false)}>
        {NAV_ITEMS.map((item, i) => (
          <Fragment key={item.href}>
            {i > 0 && <span aria-hidden="true">·</span>}
            {link(item)}
          </Fragment>
        ))}
      </div>
    </nav>
  );
}
