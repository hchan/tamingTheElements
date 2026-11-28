// `pnpm size:check`: structural checks on dist/ (no byte budgets, owner 2026-11-27): the menu entry must not pull in the Phaser or
// sim chunk, and the production bundle must not contain the __TTE__ test hook. Sizes are printed for information only.
// Run it after `pnpm build` (a `--mode test` e2e build also writes dist/). See docs/PERFORMANCE.md.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DIST = resolve(here, '../../dist');

export interface Measured {
  /** Chunk name without hash, e.g. `index` for `assets/index-BRhiXssy.js`. */
  readonly name: string;
  readonly file: string;
  readonly gzip: number;
}

const HASHED = /^(.+)-[A-Za-z0-9_-]{8}\.(js|css)$/;

/** `assets/index-BRhiXssy.js` -> `index`; `assets/index-qa-ONtr7.css` -> `index.css`. Unhashed names pass through. */
export function chunkName(file: string): string {
  const base = file.slice(file.lastIndexOf('/') + 1);
  const m = HASHED.exec(base);
  if (m === null) return base;
  return m[2] === 'css' ? `${m[1] ?? base}.css` : (m[1] ?? base);
}

/** Gzip size of index.html and every js/css file in dist/, for information only (there is no size limit). */
export function measureDist(dist: string): Measured[] {
  const out: Measured[] = [];
  const add = (rel: string): void => {
    out.push({ name: rel === 'index.html' ? 'index.html' : chunkName(rel), file: rel, gzip: gzipSync(readFileSync(join(dist, rel)), { level: 9 }).length });
  };
  add('index.html');
  const assets = join(dist, 'assets');
  if (existsSync(assets)) {
    for (const f of readdirSync(assets).sort()) if (/\.(js|css)$/.test(f)) add(`assets/${f}`);
  }
  return out;
}

/** Local `./x.js` specifiers an ES module imports statically (`import ... from "./x.js"`, `import "./x.js"`). */
export function staticImports(code: string): string[] {
  const out: string[] = [];
  for (const m of code.matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)) out.push(m[1] ?? '');
  return out;
}

/** Chunks the menu must not load up front: Phaser, and the deterministic sim (fetched by dynamic import once the menu is idle). */
const LAZY_CHUNKS = ['phaser', 'sim'] as const;

/**
 * The menu must load without Phaser or the sim: index.html must not reference the phaser chunk (script, modulepreload, stylesheet), and the
 * entry chunk must not statically import it (directly or transitively). Dynamic `import()` is how Phaser is loaded on play.
 */
export function checkMenuIsPhaserFree(dist: string): string[] {
  const failures: string[] = [];
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const lazyOf = (p: string): string | undefined => LAZY_CHUNKS.find((c) => chunkName(p) === c);
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1] ?? '');
  for (const r of refs) {
    const c = lazyOf(r);
    if (c !== undefined) failures.push(`index.html references the ${c} chunk (${r}); it must only load on play`);
  }
  if (/modulepreload/.test(html) && refs.some((r) => lazyOf(r) === 'phaser')) failures.push('index.html preloads the phaser chunk');
  const entries = refs.filter((r) => r.endsWith('.js'));
  const visited = new Set<string>();
  const walk = (rel: string, via: string): void => {
    const file = rel.replace(/^\//, '');
    if (visited.has(file)) return;
    visited.add(file);
    const path = join(dist, file);
    if (!existsSync(path)) return;
    for (const imp of staticImports(readFileSync(path, 'utf8'))) {
      const target = join(dirname(file), imp).replace(/\\/g, '/');
      const c = lazyOf(target);
      if (c !== undefined) failures.push(`${via} statically imports the ${c} chunk (via ${file})`);
      else walk(target, via);
    }
  };
  for (const e of entries) walk(e.replace(/^.*?(assets\/)/, '$1'), `entry ${e}`);
  if (entries.length === 0) failures.push('index.html has no module script; is dist/ a real build?');
  return failures;
}

/** The production bundle must never contain the `window.__TTE__` test hook (a `--mode test` build does). */
export function checkNoTestHook(dist: string): string[] {
  const failures: string[] = [];
  const assets = join(dist, 'assets');
  const files = ['index.html', ...(existsSync(assets) ? readdirSync(assets).filter((f) => /\.(js|html)$/.test(f)).map((f) => `assets/${f}`) : [])];
  for (const f of files) {
    if (readFileSync(join(dist, f), 'utf8').includes('__TTE__')) failures.push(`${f} contains the __TTE__ test hook; dist/ must be a production build`);
  }
  return failures;
}

/** Newest mtime (ms) of any file under `dir` (recursive); 0 when it does not exist. */
export function newestMtime(dir: string): number {
  if (!existsSync(dir)) return 0;
  let newest = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    newest = Math.max(newest, e.isDirectory() ? newestMtime(p) : statSync(p).mtimeMs);
  }
  return newest;
}

/** Warning when dist/index.html is older than the newest file in `src/` (so the checks may run on an old build); undefined when fresh. */
export function staleDistWarning(dist: string, srcDir: string): string | undefined {
  const built = statSync(join(dist, 'index.html')).mtimeMs;
  const src = newestMtime(srcDir);
  if (src <= built) return undefined;
  return `dist/ is older than src/ by ${Math.round((src - built) / 1000)} s; run \`pnpm build\` first, these checks read the stale output`;
}

function main(): number {
  const dist = DEFAULT_DIST;
  if (!existsSync(join(dist, 'index.html'))) {
    console.error('size:check: dist/ not found; run `pnpm build` first.');
    return 1;
  }
  // Owner (2026-11-27): no size budgets. Sizes are printed for information; only the structural guards below can fail.
  const measured = measureDist(dist);
  const w = Math.max(...measured.map((m) => m.file.length));
  for (const m of measured) console.log(`${m.file.padEnd(w)}  ${String(m.gzip).padStart(8)} B gzip`);
  const stale = staleDistWarning(dist, resolve(here, '../../src'));
  if (stale !== undefined) console.warn(`size:check WARNING: ${stale}`);
  const failures = [...checkMenuIsPhaserFree(dist), ...checkNoTestHook(dist)];
  if (failures.length > 0) {
    console.error(`\nsize:check FAILED:\n${failures.map((f) => `  - ${f}`).join('\n')}`);
    return 1;
  }
  console.log('\nsize:check: menu entry is Phaser-free and sim-free; no test hook in the bundle.');
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main());
