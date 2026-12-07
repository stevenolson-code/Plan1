/* ==========================================================================
   icons.js — simple line icons, drawn in SVG (a format for shapes that stays
   sharp at any size). They replace emojis, which look different on every
   phone and read as casual. Every icon is drawn on a 24×24 grid with the
   same stroke width, so they look like one consistent set.
   ========================================================================== */
const ICON_PATHS = {
  shield:   "M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z",
  bank:     "M3 10l9-6 9 6M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 21h18",
  percent:  "M19 5L5 19M7.5 9a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM16.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
  card:     "M3 6.5A1.5 1.5 0 014.5 5h15A1.5 1.5 0 0121 6.5v11a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 17.5v-11zM3 10h18M7 15h4",
  leaf:     "M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19c3-4 6-6 10-8",
  cap:      "M2 9l10-5 10 5-10 5L2 9zM6 11v5c2 2 10 2 12 0v-5M22 9v6",
  trend:    "M3 17l6-6 4 4 8-8M15 7h6v6",
  lock:     "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3",
  list:     "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  user:     "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-7 8-7s8 3 8 7",
  sliders:  "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
  file:     "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  mail:     "M3 6h18v12H3zM3 7l9 6 9-6",
  chat:     "M4 5h16v11H9l-5 4z",
  share:    "M12 15V3M7 8l5-5 5 5M5 13v7h14v-7",
  check:    "M5 12.5l4.5 4.5L19 7",
  layers:   "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5",
  bolt:     "M13 2L4 14h7l-1 8 9-12h-7l1-8z",
  eyeoff:   "M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c5 0 8.5 4 9.5 6-.4.9-1.3 2.2-2.6 3.4M6.6 7.6C4.6 8.9 3.2 10.8 2.5 12c1 2 4.5 6 9.5 6 1.6 0 3-.4 4.3-1M9.9 10a3 3 0 004.1 4.1",
  home:     "M3 11l9-7 9 7M5 10v10h14V10",
  plane:    "M2 13l20-8-6 15-4-6-10-1zM12 14l4-4",
  sun:      "M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  clock:    "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  anchor:   "M12 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM12 8v13M5 13a7 7 0 0014 0M8 11h8",
  refresh:  "M20 11a8 8 0 00-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0014.3 4.9L20 16M20 20v-4h-4",
  bulb:     "M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z",
};

// Returns the SVG markup for an icon, ready to drop into HTML
function icon(name, cls = "") {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[name]}"/></svg>`;
}

// Any element written as <i data-icon="mail"></i> in the HTML gets its icon filled in
function fillIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon); });
}
