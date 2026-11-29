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
