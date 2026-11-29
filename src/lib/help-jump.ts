/**
 * Jump to a page section, clearing the sticky nav (and, on a phone, scrolling
 * far enough that the sticky chart unsticks). WebKit's scrollIntoView with
 * behavior:"smooth" often stops short when a sticky ChartDock is still in view,
 * leaving the target mid-screen under the chart.
 */

export const APP_NAV_ID = "app-nav";

export function navStickyHeight(): number {
  const nav = document.querySelector(`[data-testid="${APP_NAV_ID}"]`);
  if (nav instanceof HTMLElement) return nav.getBoundingClientRect().height;
  return 0;
}

export function prefersInstantScroll(): boolean {
  return window.matchMedia("(hover: none)").matches;
}

function scrollingElement(): Element {
  return document.scrollingElement ?? document.documentElement;
}

export function scrollPageTo(top: number, behavior?: ScrollBehavior): void {
  const b = behavior ?? (prefersInstantScroll() ? "auto" : "smooth");
  scrollingElement().scrollTo({ top: Math.max(0, top), behavior: b });
}

/** Open a disclosure that contains or is the target, so its position is correct. */
function openDetails(el: HTMLElement): void {
  if (el instanceof HTMLDetailsElement) el.open = true;
  const parent = el.closest("details");
  if (parent) parent.open = true;
}

export function jumpToSection(id: string, behavior?: ScrollBehavior): void {
  const el = document.getElementById(id);
  if (!el) return;
  openDetails(el);
  const margin = navStickyHeight();
  el.style.scrollMarginTop = `${margin}px`;
  const top = Math.max(0, window.scrollY + el.getBoundingClientRect().top - margin);
  scrollPageTo(top, behavior ?? (prefersInstantScroll() ? "auto" : "smooth"));
}

/** Bottom edge of whatever is pinned at the top right now: the nav, and the chart dock while it is stuck. */
export function stickyTopClearance(): number {
  let clear = 0;
  const nav = document.querySelector(`[data-testid="${APP_NAV_ID}"]`);
  if (nav instanceof HTMLElement) clear = nav.getBoundingClientRect().bottom;
  for (const dock of document.querySelectorAll('[data-testid="chart-dock"]')) {
    if (!(dock instanceof HTMLElement) || getComputedStyle(dock).position !== "sticky") continue;
    const r = dock.getBoundingClientRect();
    if (r.top <= clear + 2 && r.bottom > clear) clear = r.bottom;
  }
  return clear;
}

/**
 * Close the disclosure that holds `from` (a Hide button) and bring its header back into view,
 * clear of the sticky nav and chart dock, so the reader never has to scroll back up to find it.
 */
export function collapseAndReveal(from: HTMLElement): void {
  const details = from.closest("details");
  if (!details) return;
  details.open = false;
  const header = details.querySelector(":scope > summary") ?? details;
  requestAnimationFrame(() => {
    const r = header.getBoundingClientRect();
    const clear = stickyTopClearance();
    const bottom = window.visualViewport?.height ?? window.innerHeight;
    if (r.top < clear || r.bottom > bottom) scrollPageTo(window.scrollY + r.top - clear - 8, "auto");
  });
}
