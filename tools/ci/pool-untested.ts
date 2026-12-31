/** Untested-module scan behind `pool:check --next` (`untested <path> [small]` lines). Pure except readTsTree; split from pool-check-next.ts and re-exported there. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Dirs scanned for modules no test imports (`pool:check --next` lists them as S test candidates). */
export const UNTESTED_DIRS = ['src/game', 'src/ui', 'tools/ci'] as const;
const isTestFile = (p: string): boolean => /\.(test|spec)\.ts$/.test(p);
/** A helper a test reaches through: imports made by these files count as imports by the tests that use them. */
const isHelperFile = (p: string): boolean => /(test-?kit|testing|support|helpers?)[^/]*\.ts$/.test(p) || p.startsWith('tests/');
const REEXPORT_RE = /export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\s*['"](\.{1,2}\/[^'"]*)['"]/g;
const IMPORT_RE = /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]*)['"]/g;

function resolveImport(from: string, spec: string, files: ReadonlySet<string>): string | undefined {
  const parts = from.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg);
  }
  const base = parts.join('/');
  return [base, `${base}.ts`, `${base}/index.ts`, base.replace(/\.js$/, '.ts')].find((c) => files.has(c));
}

/**
 * Pure: modules under UNTESTED_DIRS that no test imports, directly or through a test-kit/helper file (helpers are followed
 * transitively; ordinary modules reached stop the walk). `files` maps repo-relative .ts path -> source text.
 */
export function untestedModules(files: ReadonlyMap<string, string>, skipSlugs: ReadonlySet<string> = new Set()): string[] {
  const known = new Set(files.keys());
  const tested = new Set<string>();
  const seen = new Set<string>();
  const queue = [...known].filter(isTestFile);
  for (const t of queue) seen.add(t);
  while (queue.length) {
    const cur = queue.pop() as string;
    for (const m of (files.get(cur) ?? '').matchAll(IMPORT_RE)) {
      const dep = resolveImport(cur, m[1] as string, known);
      if (!dep) continue;
      tested.add(dep);
      if (isHelperFile(dep) && !seen.has(dep)) { seen.add(dep); queue.push(dep); }
    }
  }
  // A module re-exported by a tested module (`export ... from`) is covered; follow chains of re-exports.
  const reexp = [...tested];
  while (reexp.length) {
    const cur = reexp.pop() as string;
    for (const m of (files.get(cur) ?? '').matchAll(REEXPORT_RE)) {
      const dep = resolveImport(cur, m[1] as string, known);
      if (dep && !tested.has(dep)) { tested.add(dep); reexp.push(dep); }
    }
  }
  for (const p of known) {
    const m = /^(.*?)\.(?:dom\.)?(?:test|spec)\.ts$/.exec(p);
    if (m && known.has(`${m[1] as string}.ts`)) tested.add(`${m[1] as string}.ts`);
  }
  const repoTests = [...known].filter((p) => /^tests\/repo\/.*\.test\.ts$/.test(p));
  const repoText = repoTests.map((p) => files.get(p) ?? '').join('\n');
  const covered = (p: string): boolean => {
    const base = (p.split('/').pop() as string).replace(/\.ts$/, '');
    if (tested.has(p) || tested.has(p.replace(/\.ts$/, '-pure.ts'))) return true;
    if (repoTests.some((t) => (t.split('/').pop() as string).includes(base))) return true;
    if (new RegExp(`(?<![\\w-])${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(repoText)) return true;
    const src = files.get(p) ?? '';
    return !/^export\s+(?:async\s+)?(?:const|let|var|function|class|enum|default|\{|\*)/m.test(src); // script wrapper or types-only
  };
  const loose = [...known].filter((p) => UNTESTED_DIRS.some((d) => p.startsWith(`${d}/`))
    && !isTestFile(p) && !isHelperFile(p) && !p.endsWith('.d.ts') && !p.endsWith('/index.ts') && !covered(p));
  return [...new Set([...loose, ...untestedToolFiles(files)])].filter((p) => !skipSlugs.has(`untested-${toolBase(p)}`)).sort();
}

const toolBase = (p: string): string => (p.split('/').pop() as string).replace(/\.ts$/, '');

/** Thin CLI wrappers below this many lines are not suggested. */
export const TOOL_MIN_LINES = 40;
const toolExcluded = (p: string): boolean => p.startsWith('tools/assets/') || p === 'tools/gen/record-golden.ts' || /golden|baseline/.test(p);

/**
 * Pure: every `tools/<dir>/<name>.ts` (any dir, not only tools/ci) of at least TOOL_MIN_LINES lines that no *.test.ts under
 * tests/ or tools/ imports by its `<dir>/<name>` path. Skips tools/assets, record-golden and golden/baseline files.
 */
export function untestedToolFiles(files: ReadonlyMap<string, string>): string[] {
  const testText = [...files].filter(([p]) => isTestFile(p) && (p.startsWith('tests/') || p.startsWith('tools/'))).map(([, t]) => t).join('\n');
  const imported = new Set<string>();
  for (const m of testText.matchAll(/(?:from|import)\s*\(?\s*['"][^'"]*?([\w-]+\/[\w.-]+?)(?:\.[jt]s)?['"]/g)) imported.add(m[1] as string);
  // A no-export CLI script cannot be imported; a test that names its `tools/<dir>/<name>.ts` path (to spawn it) covers it.
  for (const m of testText.matchAll(/['"`/]tools\/([\w-]+\/[\w-]+)\.ts['"`]/g)) imported.add(m[1] as string);
  // tests/sim/tool-cli-run `runTool('<name>.ts', ..)` spawns tools/sim/<name>.ts.
  for (const [p, t] of files) {
    if (!isTestFile(p) || !/from\s*['"][^'"]*tool-cli-run['"]/.test(t)) continue;
    for (const m of t.matchAll(/\brunTool\(\s*['"]([\w-]+)\.ts['"]/g)) imported.add(`sim/${m[1] as string}`);
  }
  return [...files].filter(([p, src]) => {
    const m = /^tools\/([^/]+)\/([^/]+)\.ts$/.exec(p);
    if (!m || isTestFile(p) || p.endsWith('.d.ts') || toolExcluded(p)) return false;
    const own = `${m[1] as string}/${m[2] as string}`;
    // A test importing a sibling `<name>-pure` / `<name>-summarize` module covers the tool too.
    return src.split('\n').length >= TOOL_MIN_LINES && !imported.has(own) && ![...imported].some((i) => i.startsWith(`${own}-`));
  }).map(([p]) => p).sort();
}

/** Slugs that already own an `untested-<name>` idea (ideas/done, ideas/brainstorm) or a live claim; their modules are not suggested again. */
export function untestedSkipSlugs(top: string, claimSlugs: Iterable<string> = []): Set<string> {
  const out = new Set<string>();
  for (const d of ['ideas/done', 'ideas/brainstorm']) {
    if (!existsSync(join(top, d))) continue;
    for (const f of readdirSync(join(top, d))) if (f.startsWith('untested-') && f.endsWith('.md')) out.add(f.slice(0, -3));
  }
  for (const s of claimSlugs) if (s.startsWith('untested-')) out.add(s);
  return out;
}

/** Reads every .ts under src, tests and tools (skips node_modules and dot dirs). */
export function readTsTree(top: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (rel: string): void => {
    for (const e of readdirSync(join(top, rel), { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.ts')) out.set(r, readFileSync(join(top, r), 'utf8'));
    }
  };
  for (const d of ['src', 'tests', 'tools']) if (existsSync(join(top, d))) walk(d);
  return out;
}

export const UNTESTED_CAP = 15;
/** Output lines for `--next`: `untested <path> [small]`, capped, with a trailing count when truncated. */
export function untestedLines(paths: readonly string[], all = false): string[] {
  const out = (all ? paths : paths.slice(0, UNTESTED_CAP)).map((p) => `untested ${p} [small]`);
  if (!all && paths.length > UNTESTED_CAP) out.push(`untested: ${String(paths.length - UNTESTED_CAP)} more`);
  return out;
}
