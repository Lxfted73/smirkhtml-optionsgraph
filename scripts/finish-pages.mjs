#!/usr/bin/env node
/**
 * Finish the GitHub Pages build in dist/client.
 *
 * 1. TanStack Start's SPA build writes `_shell.html`. The shell is rendered by the SSR build,
 *    which names the stylesheet with its own hash, so the link can point at a file that the
 *    client build never wrote. Point every missing /assets/ reference at the real file.
 * 2. Copy the shell to index.html (the root) and 404.html (GitHub Pages serves it for deep
 *    links such as /smirkhtml-optionsgraph/price, and the router takes over in the browser).
 * 3. Add .nojekyll, drop the platform install tutorial (it needs a server), and fail the build
 *    if the shell still references a file that does not exist.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const BASE = "/smirkhtml-optionsgraph/";
const root = process.argv[2] ?? "dist/client";

export function fixAssetRefs(html, files) {
  const real = new Set(files);
  return html.replace(/(\/assets\/)([A-Za-z0-9._-]+?)-([A-Za-z0-9_-]{8})\.(css|js)/g, (match, dir, name, _hash, ext) => {
    const file = `${name}-${_hash}.${ext}`;
    if (real.has(file)) return match;
    const candidates = files.filter((f) => f.startsWith(`${name}-`) && f.endsWith(`.${ext}`));
    if (candidates.length !== 1) throw new Error(`Cannot map ${match} to a built file (${candidates.length} candidates)`);
    return `${dir}${candidates[0]}`;
  });
}

export function missingRefs(html, base, dir) {
  const missing = [];
  const re = new RegExp(`${base.replace(/\//g, "\\/")}([A-Za-z0-9._/-]+\\.(?:css|js|svg|png|webmanifest))`, "g");
  for (const m of html.matchAll(re)) if (!existsSync(join(dir, m[1]))) missing.push(m[0]);
  return [...new Set(missing)];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const shellPath = join(root, "_shell.html");
  if (!existsSync(shellPath)) throw new Error(`${shellPath} not found. Run the build with GITHUB_PAGES=1 first.`);
  const assets = readdirSync(join(root, "assets"));
  const html = fixAssetRefs(readFileSync(shellPath, "utf8"), assets);
  const missing = missingRefs(html, BASE, root);
  if (missing.length) throw new Error(`Shell references missing files: ${missing.join(", ")}`);
  writeFileSync(join(root, "index.html"), html);
  writeFileSync(join(root, "404.html"), html);
  writeFileSync(join(root, ".nojekyll"), "");
  rmSync(join(root, "__grok", "install"), { recursive: true, force: true });
  console.log(`[pages] wrote ${root}/index.html and 404.html (base ${BASE})`);
}
