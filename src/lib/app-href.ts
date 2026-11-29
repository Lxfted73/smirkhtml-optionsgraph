/** In-app href that keeps the GitHub Pages base path. */
export function appHref(path: string, search = ""): string {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, "");
  const resolved = path === "/" ? `${base}/` : `${base}${path}`;
  const query = search.replace(/^\?/, "");
  return query ? `${resolved}?${query}` : resolved;
}
