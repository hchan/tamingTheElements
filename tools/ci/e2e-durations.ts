/**
 * Rewrites `tools/ci/e2e-durations.json` (seconds and test count per spec) from a Playwright `results.json`.
 *   corepack pnpm e2e:durations -- --from <results.json> [--write [--force]] [--full] [--orphans] [--sha <sha>] [--upper-bound a.spec.ts,b.spec.ts]
 * `--from` rewrites only the entries of specs the run executed (other rows stay byte-identical, so a short run dirties nothing else); `--full` replaces the whole file.
 * `--sync-src [--write]` re-stamps each spec's `srcTests` (static `test(` count) after a spec is trimmed or grown, without a results.json,
 * and rescales sec and tests of a trimmed, loop-free spec whose recorded tests exceed its static count (rescaleTrimmed),
 * and adds an entry (sec = median of existing, estimated) for each tests/e2e spec missing from the file.
 * `--only a.spec.ts,b.spec.ts` (or `--branch`: the specs changed vs main) restricts that to those entries, so branches stop conflicting on the json.
 * Without `--write` it prints the diff against the current file and changes nothing.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { buildTestsIn, durationsPath, listSpecs, listSrc, loadRules, orphanSpecs, type Durations } from './touched-specs';

type PwResult = { duration: number; startTime?: string };
type PwSpec = { title: string; tags?: string[]; file: string; tests: { results: PwResult[] }[] };
type PwSuite = { title?: string; file?: string; specs?: PwSpec[]; suites?: PwSuite[] };
export type PwResults = { suites: PwSuite[]; config?: { rootDir?: string } };

const norm = (file: string, rootDir?: string): string => {
  let f = file.replace(/\\/g, '/');
  if (rootDir && f.startsWith(`${rootDir}/`)) f = f.slice(rootDir.length + 1);
  return f.replace(/^tests\/e2e\//, '');
};

const span = (r: PwResult | undefined): [number, number] | undefined => {
  const a = r?.startTime ? Date.parse(r.startTime) : NaN;
  return r && Number.isFinite(a) ? [a, a + r.duration] : undefined;
};

/**
 * Wall-clock share of one attempt: its interval divided, at each instant, by the number of attempts running then (processor sharing).
 * A full run uses several workers on a shared software GPU, so a test's own duration is inflated by its neighbours (keyboard.spec.ts:
 * 142 s in a 4-worker run, 20 s alone) and raw durations sum to far more than the run took. The shares sum to the run's busy wall time,
 * which is the cost of dropping a spec. With one worker (or no `startTime`) the share equals `duration`.
 */
function wallSharer(all: [number, number][]): (iv: [number, number]) => number {
  const pts = [...new Set(all.flatMap(([a, b]) => [a, b]))].sort((x, y) => x - y);
  const idx = new Map(pts.map((p, i) => [p, i] as const));
  const diff = new Array<number>(pts.length + 1).fill(0);
  for (const [a, b] of all) {
    diff[idx.get(a) as number] = (diff[idx.get(a) as number] as number) + 1;
    diff[idx.get(b) as number] = (diff[idx.get(b) as number] as number) - 1;
  }
  const conc: number[] = [];
  let run = 0;
  for (let i = 0; i < pts.length; i++) conc.push((run += diff[i] as number));
  return ([a, b]) => {
    let sum = 0;
    for (let i = idx.get(a) as number; i < (idx.get(b) as number); i++) sum += ((pts[i + 1] as number) - (pts[i] as number)) / Math.max(conc[i] as number, 1);
    return sum;
  };
}

/** Wall-share seconds per spec file (paths relative to tests/e2e; first attempt of each test, see wallSharer), count tests, and aggregate `@smoke`. */
export function summarize(res: PwResults, meta: { source: string; sha: string; recordedAt: string }, upperBound: string[] = [], srcTestsOf?: (spec: string) => number): Durations {
  const ms: Record<string, number> = {};
  const n: Record<string, number> = {};
  let smokeMs = 0;
  let smokeN = 0;
  const all: [number, number][] = [];
  const collect = (s: PwSuite): void => {
    for (const sp of s.specs ?? []) for (const tt of sp.tests) for (const r of tt.results) { const iv = span(r); if (iv && iv[1] > iv[0]) all.push(iv); }
    for (const c of s.suites ?? []) collect(c);
  };
  for (const s of res.suites) collect(s);
  const sharer = wallSharer(all);
  const shareOf = (r: PwResult | undefined): number => {
    const iv = span(r);
    return iv && iv[1] > iv[0] ? sharer(iv) : (r?.duration ?? 0);
  };
  const walk = (s: PwSuite, titles: string[]): void => {
    const t = s.title ? [...titles, s.title] : titles;
    for (const sp of s.specs ?? []) {
      const f = norm(sp.file, res.config?.rootDir);
      const d = sp.tests.reduce((a, tt) => a + shareOf(tt.results[0]), 0);
      ms[f] = (ms[f] ?? 0) + d;
      n[f] = (n[f] ?? 0) + sp.tests.length;
      if ((sp.tags ?? []).includes('smoke') || [...t, sp.title].join(' ').includes('@smoke')) {
        smokeMs += d;
        smokeN += sp.tests.length;
      }
    }
    for (const c of s.suites ?? []) walk(c, t);
  };
  for (const s of res.suites) walk(s, []);
  const ub = new Set(upperBound);
  const specs: Durations['specs'] = {};
  for (const f of Object.keys(ms).sort()) specs[f] = { sec: Math.round((ms[f] as number) / 1000), tests: n[f] as number, ...(srcTestsOf ? { srcTests: srcTestsOf(f) } : {}), ...(ub.has(f) ? { upperBound: true as const } : {}) };
  return { schema: 1, ...meta, smoke: { sec: Math.round(smokeMs / 1000), tests: smokeN }, specs };
}

/** Keys sorted, one spec per line, so diffs stay small. */
export function renderDurations(d: Durations): string {
  const line = (v: Durations['specs'][string]): string => `{ "sec": ${v.sec}, "tests": ${v.tests}${v.srcTests === undefined ? '' : `, "srcTests": ${v.srcTests}`}${v.upperBound ? ', "upperBound": true' : ''} }`;
  const specs = Object.keys(d.specs)
    .sort()
    .map((k) => `    ${JSON.stringify(k)}: ${line(d.specs[k] as Durations['specs'][string])}`)
    .join(',\n');
  return [
    '{',
    `  "schema": 1,`,
    `  "source": ${JSON.stringify(d.source)},`,
    `  "sha": ${JSON.stringify(d.sha)},`,
    `  "recordedAt": ${JSON.stringify(d.recordedAt)},`,
    `  "smoke": { "sec": ${d.smoke.sec}, "tests": ${d.smoke.tests} },`,
    '  "specs": {',
    specs,
    '  }',
    '}',
    '',
  ].join('\n');
}

export type DurationsDiff = { moved: { spec: string; from: number; to: number }[]; added: string[]; removed: string[] };

/** Specs that moved by more than 20%, specs added and specs removed. */
export function diffDurations(oldD: Durations, newD: Durations): DurationsDiff {
  const moved: DurationsDiff['moved'] = [];
  for (const [spec, v] of Object.entries(newD.specs)) {
    const o = oldD.specs[spec];
    if (!o) continue;
    const base = Math.max(o.sec, 1);
    if (Math.abs(v.sec - o.sec) / base > 0.2) moved.push({ spec, from: o.sec, to: v.sec });
  }
  return {
    moved,
    added: Object.keys(newD.specs).filter((s) => !oldD.specs[s]),
    removed: Object.keys(oldD.specs).filter((s) => !newD.specs[s]),
  };
}

/** A partial run: entries for the executed specs come from `next`; every other row (and the smoke block when the run had no smoke test) stays as recorded. */
export function mergeDurations(oldD: Durations, next: Durations): Durations {
  return { ...next, smoke: next.smoke.tests > 0 ? next.smoke : oldD.smoke, specs: { ...oldD.specs, ...next.specs } };
}

/** Stamp every spec with its current static `test(` count (no results.json needed); `sec` and `tests` stay as recorded. */
export function syncSrcTests(d: Durations, srcTestsOf: (spec: string) => number, allSpecs: string[] = [], only?: string[]): Durations {
  const specs: Durations['specs'] = {};
  const mine = only ? new Set(only) : undefined;
  for (const [k, v] of Object.entries(d.specs)) specs[k] = !mine || mine.has(k) ? { ...v, srcTests: srcTestsOf(k) } : v;
  const missing = missingSpecs(d, allSpecs).filter((s) => !mine || mine.has(s));
  if (missing.length) {
    const secs = Object.values(d.specs).map((v) => v.sec).sort((a, b) => a - b);
    const sec = secs.length ? (secs[Math.floor(secs.length / 2)] as number) : 10;
    for (const k of missing) specs[k] = { sec, tests: srcTestsOf(k), srcTests: srcTestsOf(k) };
  }
  return { ...d, specs };
}

/** True when the source declares tests inside a loop (`for (` / `.forEach(`), so a run's test count can exceed the static `test(` count. */
export const hasLoopTests = (src: string): boolean => /\bfor\s*\(|\.forEach\(/.test(src);

/**
 * Specs trimmed after the run that recorded them keep their old `sec` and `tests` (restamp is merge-only: only specs that ran change), so a trimmed spec
 * ranks as slow. For a spec with no loop-generated tests whose recorded `tests` exceeds its static count, scale `sec` by srcTests/tests and set `tests` to
 * the static count (an estimate until the next run restamps it). Loop specs are left alone.
 */
export function rescaleTrimmed(d: Durations, srcTestsOf: (spec: string) => number, loopy: (spec: string) => boolean, only?: string[]): Durations {
  const specs: Durations['specs'] = {};
  for (const [k, v] of Object.entries(d.specs)) {
    const n = srcTestsOf(k);
    const hit = (!only || only.includes(k)) && n > 0 && v.tests > n && !loopy(k);
    specs[k] = hit ? { ...v, sec: Math.max(1, Math.round((v.sec * n) / v.tests)), tests: n } : v;
  }
  return { ...d, specs };
}

/** Specs on disk with no entry in the durations file; `--sync-src` adds them with an estimated `sec` (the median). */
export const missingSpecs = (d: Durations, allSpecs: string[]): string[] => allSpecs.filter((s) => !d.specs[s]);

/** Specs whose recorded `srcTests` differs from the current static count (or is absent). */
export function staleSrcTests(d: Durations, srcTestsOf: (spec: string) => number, only?: string[]): { spec: string; recorded: number | undefined; actual: number }[] {
  return Object.entries(d.specs)
    .filter(([spec]) => !only || only.includes(spec))
    .map(([spec, v]) => ({ spec, recorded: v.srcTests, actual: srcTestsOf(spec) }))
    .filter((r) => r.recorded !== r.actual);
}

/** Whole days between `recordedAt` and `nowMs` (NaN when the stamp is unreadable). */
export const durationsAgeDays = (d: Pick<Durations, 'recordedAt'>, nowMs: number): number => Math.floor((nowMs - Date.parse(d.recordedAt)) / 86_400_000);

/** Recorded rankings older than this are stale: a scout ranking from them wasted two builders (2026-12-21). */
export const STALE_AFTER_DAYS = 7;

/** True when the file is older than `STALE_AFTER_DAYS` or its stamp is unreadable. */
export const durationsStale = (d: Pick<Durations, 'recordedAt'>, nowMs: number): boolean => !(durationsAgeDays(d, nowMs) <= STALE_AFTER_DAYS);

/** Specs under tests/e2e that this branch changed against main (paths relative to tests/e2e). */
export function branchSpecs(): string[] {
  const out = execFileSync('git', ['diff', '--name-only', 'main...HEAD', '--', 'tests/e2e'], { encoding: 'utf8' });
  return out.split('\n').map((l) => l.trim()).filter((l) => l.endsWith('.spec.ts')).map((l) => l.replace(/^tests\/e2e\//, ''));
}

function main(argv: string[]): number {
  const args = argv[0] === '--' ? argv.slice(1) : argv;
  const usage = 'usage: e2e:durations -- --from <results.json> [--write [--force]] [--full] [--orphans] [--sha <sha>] [--upper-bound <ids,comma>] | --sync-src [--write] [--only <a.spec.ts,...> | --branch] | --age';
  const VALUE_FLAGS = ['--from', '--sha', '--upper-bound', '--only'];
  const KNOWN = [...VALUE_FLAGS, '--sync-src', '--branch', '--age', '--write', '--force', '--full', '--orphans'];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    if (VALUE_FLAGS.includes(a)) {
      const v = args[i + 1];
      if (v === undefined || v.startsWith('--')) {
        console.error(`e2e:durations: ${a} needs a value\n${usage}`);
        return 2;
      }
      i++;
    } else if (!KNOWN.includes(a)) {
      console.error(`e2e:durations: unknown flag ${a}\n${usage}`);
      return 2;
    }
  }
  const val = (flag: string): string | undefined => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const readJson = <T>(path: string): T | undefined => {
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as T;
    } catch {
      console.error(`e2e:durations: cannot parse ${path}`);
      return undefined;
    }
  };
  if (args.includes('--age')) {
    const cur = readJson<Durations>(durationsPath);
    if (!cur) return 1;
    const stale = durationsStale(cur, Date.now());
    console.log(`e2e-durations.json recorded ${cur.recordedAt} (${durationsAgeDays(cur, Date.now())} days old, sha ${cur.sha})${stale ? `: STALE (over ${STALE_AFTER_DAYS} days); re-record from the newest nightly: e2e:durations -- --from <results.json> --write` : ''}`);
    return stale ? 3 : 0;
  }
  if (args.includes('--sync-src')) {
    const cur = readJson<Durations>(durationsPath);
    if (!cur) return 1;
    const all = listSpecs();
    const only = args.includes('--branch') ? branchSpecs() : val('--only')?.split(',').filter(Boolean);
    const loopy = (spec: string): boolean => { try { return hasLoopTests(readFileSync(join('tests/e2e', spec), 'utf8')); } catch { return true; } };
    const next = rescaleTrimmed(syncSrcTests(cur, buildTestsIn(), all, only), buildTestsIn(), loopy, only);
    for (const a of missingSpecs(cur, all).filter((s) => !only || only.includes(s))) console.log(`added ${a} (sec estimated)`);
    for (const r of staleSrcTests(cur, buildTestsIn(), only)) console.log(`srcTests ${r.spec}: ${r.recorded ?? 'none'} -> ${r.actual}`);
    if (args.includes('--write')) {
      writeFileSync(durationsPath, renderDurations(next));
      console.log(`wrote ${durationsPath}`);
    }
    return 0;
  }
  const from = val('--from');
  if (!from) {
    console.error(usage);
    return 2;
  }
  const outPath = process.env.TTE_DURATIONS_PATH ?? durationsPath;
  let oldD: Durations | undefined;
  let corrupt = false;
  try {
    oldD = JSON.parse(readFileSync(outPath, 'utf8')) as Durations;
  } catch (e) {
    oldD = undefined;
    // A missing file is the first run and stays quiet; anything else is reported.
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      corrupt = true;
      console.error(`e2e:durations: cannot read ${outPath}: ${(e as Error).message}`);
    }
  }
  if (corrupt && args.includes('--write') && !args.includes('--force')) {
    console.error(`e2e:durations: refusing to overwrite the unreadable ${outPath} (the upperBound flags would be lost); fix the file or pass --force`);
    return 1;
  }
  const sha = val('--sha') ?? execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  const upper = val('--upper-bound')?.split(',').filter(Boolean) ?? Object.entries(oldD?.specs ?? {}).filter(([, v]) => v.upperBound).map(([k]) => k);
  const res = readJson<PwResults>(from);
  if (!res) return 1;
  const source = basename(dirname(from)) || from;
  const ran = summarize(res, { source, sha, recordedAt: new Date().toISOString() }, upper, buildTestsIn());
  const next = oldD && !args.includes('--full') ? mergeDurations(oldD, ran) : ran;
  const specCount = Object.keys(ran.specs).length;
  const testCount = Object.values(ran.specs).reduce((a, v) => a + v.tests, 0);
  console.log(`${specCount} specs, ${testCount} tests, smoke ${next.smoke.tests} tests in ${next.smoke.sec} s`);
  if (oldD) {
    const d = diffDurations(oldD, next);
    for (const m of d.moved) console.log(`moved >20%: ${m.spec} ${m.from}s -> ${m.to}s`);
    for (const a of d.added) console.log(`added: ${a}`);
    for (const r of d.removed) console.log(`removed: ${r}`);
  }
  if (args.includes('--orphans')) {
    const all = listSpecs();
    console.log(`specs missing from the durations file: ${all.filter((s) => !next.specs[s]).join(', ') || 'none'}`);
    console.log(`specs no rule reaches: ${orphanSpecs(all, loadRules(), listSrc()).join(', ') || 'none'}`);
  }
  if (args.includes('--write')) {
    writeFileSync(outPath, renderDurations(next));
    console.log(`wrote ${outPath}`);
  }
  return 0;
}

if (process.argv[1]?.endsWith('e2e-durations.ts')) process.exit(main(process.argv.slice(2)));
