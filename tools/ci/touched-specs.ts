/**
 * Touched-spec selector for the tiered gate (T2): from the changed files, pick the e2e specs worth running before a
 * push. `selectSpecs` is pure (no I/O); the file helpers and the CLI at the bottom do the reading. Rules are data in
 * `touched-specs.json`, timings in `e2e-durations.json` (refreshed by `e2e-durations.ts`).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { SPEC_RE, grepFor, matches, parsePositive, stemOf, stemSpecs } from './touched-specs-match';

export { globToRegExp, grepFor, maxOrphans, mentionsDir, orphanMessage, orphanSpecs, parsePositive } from './touched-specs-match';

export type Area = { area: string; globs: string[]; specs: string[]; narrow?: 'stem' };
export type Rules = {
  schema: 1;
  noE2e: string[];
  infra: string[];
  areas: Area[];
  broadAlways: string[];
  broadCapSec: number;
  budgetSec: number;
  maxTests: number;
};
export type Durations = {
  schema: 1;
  source: string;
  sha: string;
  recordedAt: string;
  smoke: { sec: number; tests: number };
  specs: Record<string, { sec: number; tests: number; srcTests?: number; upperBound?: true }>;
};
export type Selection = {
  specs: string[];
  deferred: string[];
  removed: string[];
  reasons: Record<string, string>;
  broad: boolean;
  noE2e: boolean;
  estSec: number;
  estTests: number;
};
export type SelectOpts = {
  budgetSec: number;
  maxTests: number;
  /** Specs (ids) that import the given tests/e2e file (id relative to tests/e2e), directly or transitively. */
  importers: (file: string) => string[];
  /** Number of `test(` calls in a spec's source, used only for specs missing from the durations file. */
  testsIn: (spec: string) => number;
};

const E2E_DIR = 'tests/e2e/';
const MAX_IMPORTERS = 20;
const UNKNOWN_SEC_PER_TEST = 25;
const UNKNOWN_SEC = 120;

export function costOf(spec: string, durations: Durations, opts: SelectOpts): { sec: number; tests: number } {
  const d = durations.specs[spec];
  if (d) return { sec: d.sec, tests: d.tests };
  const n = opts.testsIn(spec);
  return n > 0 ? { sec: UNKNOWN_SEC_PER_TEST * n, tests: n } : { sec: UNKNOWN_SEC, tests: 1 };
}

/** One warning line naming specs with no durations entry (costed by the unknown-spec default), or '' when none. */
export function missingDurationsWarning(specs: readonly string[], durations: Durations): string {
  const m = specs.filter((s) => durations.specs[s] === undefined);
  if (m.length === 0) return '';
  return `warning: no e2e-durations.json entry for ${m.join(', ')}; using the default estimate (refresh with tools/ci/e2e-durations.ts)\n`;
}

/** True when a changed file can affect e2e: not noE2e, or noE2e but also reached by an area glob (png-lite.ts). */
export function isE2eRelevant(file: string, rules: Rules): boolean {
  return !matches(rules.noE2e, file) || matches(rules.areas.flatMap((a) => a.globs), file);
}

/** Broad run: the always-specs plus the cheapest spec of each area, within `broadCapSec`. */
function addBroadSpecs(
  rules: Rules,
  durations: Durations,
  opts: SelectOpts,
  known: Set<string>,
  prio: Map<string, number>,
  add: (spec: string, p: number, why: string) => void,
): void {
  for (const s of rules.broadAlways) add(s, 3, 'broad');
  const byCheap = (x: { spec: string; sec: number }, y: { spec: string; sec: number }): number => x.sec - y.sec || (x.spec < y.spec ? -1 : 1);
  const cheapest: { spec: string; sec: number }[] = [];
  for (const a of rules.areas) {
    const cands = a.specs.filter((s) => known.has(s)).map((spec) => ({ spec, sec: costOf(spec, durations, opts).sec }));
    if (cands.length > 0) cheapest.push([...cands].sort(byCheap)[0] as { spec: string; sec: number });
  }
  cheapest.sort(byCheap);
  let spent = rules.broadAlways.filter((s) => known.has(s)).reduce((n, s) => n + costOf(s, durations, opts).sec, 0);
  for (const c of cheapest) {
    if (prio.has(c.spec) || spent + c.sec > rules.broadCapSec) continue;
    spent += c.sec;
    add(c.spec, 3, 'broad');
  }
}

/** Fill specs in priority order (0 always runs; later ones only within the budget), the rest are deferred. */
function packByBudget(
  prio: Map<string, number>,
  reasons: Record<string, string>,
  durations: Durations,
  opts: SelectOpts,
): { specs: string[]; deferred: string[]; estSec: number; estTests: number } {
  let estSec = durations.smoke.sec;
  let estTests = durations.smoke.tests;
  const specs: string[] = [];
  const deferred: string[] = [];
  const byCost = (a: string, b: string): number => costOf(a, durations, opts).sec - costOf(b, durations, opts).sec || (a < b ? -1 : 1);
  for (let p = 0; p <= 3; p++) {
    const group = [...prio.entries()].filter(([, q]) => q === p).map(([s]) => s).sort(byCost);
    for (const s of group) {
      const c = costOf(s, durations, opts);
      if (p === 0 || (estSec + c.sec <= opts.budgetSec && estTests + c.tests <= opts.maxTests)) {
        specs.push(s);
        estSec += c.sec;
        estTests += c.tests;
      } else {
        deferred.push(s);
        reasons[s] = `${reasons[s] as string}; deferred to nightly (budget)`;
      }
    }
  }
  return { specs, deferred, estSec, estTests };
}

export function selectSpecs(changed: string[], rules: Rules, durations: Durations, allSpecs: string[], opts: SelectOpts): Selection {
  const known = new Set(allSpecs);
  const prio = new Map<string, number>();
  const reasons: Record<string, string> = {};
  const removed: string[] = [];
  let broad = false;
  let relevant = false;
  const add = (spec: string, p: number, why: string): void => {
    if (!known.has(spec)) return;
    const cur = prio.get(spec);
    if (cur === undefined || p < cur) {
      prio.set(spec, p);
      reasons[spec] = why;
    }
  };

  for (const file of [...changed].sort()) {
    // An area glob wins over noE2e (tools/assets/png-lite.ts is noE2e by directory but a spec imports it).
    if (!isE2eRelevant(file, rules)) continue;
    relevant = true;
    if (file.startsWith(E2E_DIR)) {
      const rel = file.slice(E2E_DIR.length);
      if (SPEC_RE.test(rel)) {
        if (known.has(rel)) add(rel, 0, 'changed');
        else removed.push(rel);
        continue;
      }
      const imp = opts.importers(rel);
      if (imp.length === 0 || imp.length > MAX_IMPORTERS) broad = true;
      else for (const s of imp) add(s, 0, `imports ${rel}`);
      continue;
    }
    if (matches(rules.infra, file)) broad = true;
    const isSrc = file.startsWith('src/');
    const stem = isSrc ? stemSpecs(stemOf(file), allSpecs) : [];
    let found = 0;
    for (const s of stem) add(s, 1, `stem ${stemOf(file)}`);
    found += stem.length;
    for (const a of rules.areas) {
      if (!matches(a.globs, file)) continue;
      if (a.narrow === 'stem' && stem.length > 0) continue;
      for (const s of a.specs) add(s, 2, `area ${a.area}`);
      found += a.specs.filter((s) => known.has(s)).length;
    }
    if (isSrc && found === 0) broad = true;
    // Any other path selects @smoke only (always included below).
  }

  if (!relevant) {
    return { specs: [], deferred: [], removed, reasons: {}, broad: false, noE2e: true, estSec: 0, estTests: 0 };
  }

  if (broad) addBroadSpecs(rules, durations, opts, known, prio, add);

  const { specs, deferred, estSec, estTests } = packByBudget(prio, reasons, durations, opts);
  return { specs: specs.sort(), deferred: deferred.sort(), removed, reasons, broad, noE2e: false, estSec, estTests };
}


// ---- file helpers (I/O) ----

export const rulesPath = 'tools/ci/touched-specs.json';
export const durationsPath = 'tools/ci/e2e-durations.json';

export const loadRules = (root = '.'): Rules => JSON.parse(readFileSync(join(root, rulesPath), 'utf8')) as Rules;
export const loadDurations = (root = '.'): Durations => JSON.parse(readFileSync(join(root, durationsPath), 'utf8')) as Durations;

function walkFiles(base: string, test: (name: string) => boolean): string[] {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const e of readdirSync(join(base, dir), { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) walk(join(dir, e.name), rel);
      else if (test(e.name)) out.push(rel);
    }
  };
  walk('', '');
  return out.sort();
}

/** Every `*.spec.ts` under tests/e2e as ids relative to it (forward slashes), sorted. */
export const listSpecs = (root = '.'): string[] => walkFiles(join(root, 'tests/e2e'), (n) => SPEC_RE.test(n));

/** Every tracked-or-not `.ts` file under src, relative to the root. */
export const listSrc = (root = '.'): string[] => walkFiles(join(root, 'src'), (n) => /\.(ts|css)$/.test(n)).map((f) => `src/${f}`);

const IMPORT_RE = /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;

/** Static relative-import scan of tests/e2e: `importers(file)` returns the specs that reach `file`, transitively. */
export function buildImporters(root = '.'): (file: string) => string[] {
  const base = join(root, 'tests/e2e');
  const files = walkFiles(base, (n) => /\.[cm]?tsx?$/.test(n));
  const fileSet = new Set(files);
  const reverse = new Map<string, Set<string>>();
  for (const f of files) {
    const src = readFileSync(join(base, f), 'utf8');
    for (const m of src.matchAll(IMPORT_RE)) {
      const target = posix.normalize(posix.join(posix.dirname(f), m[1] as string));
      const hit = [target, `${target}.ts`, `${target}/index.ts`].find((c) => fileSet.has(c));
      if (!hit) continue;
      if (!reverse.has(hit)) reverse.set(hit, new Set());
      (reverse.get(hit) as Set<string>).add(f);
    }
  }
  return (file) => {
    const seen = new Set<string>();
    const queue = [file];
    while (queue.length) {
      for (const p of reverse.get(queue.pop() as string) ?? []) {
        if (!seen.has(p)) {
          seen.add(p);
          queue.push(p);
        }
      }
    }
    return [...seen].filter((f) => SPEC_RE.test(f)).sort();
  };
}

export function buildTestsIn(root = '.'): (spec: string) => number {
  return (spec) => {
    const p = join(root, 'tests/e2e', spec);
    if (!existsSync(p)) return 0;
    return countTests(readFileSync(p, 'utf8'));
  };
}

// A test call at statement start, or after `if (...)`, `else`, `&&`, `||`, `??` (day-rotation specs gate a test on a condition).
const TEST_CALL_RE = /(?:^\s*|\)\s*|\belse\s+|&&\s*|\|\|\s*|\?\?\s*)test\(/g;
// `test.skip('title', fn)` declares a skipped test; `test.skip(cond, 'why')` inside a body does not (first argument is not a string).
const SKIP_TITLE_RE = /(?:^\s*|\)\s*|\belse\s+|&&\s*|\|\|\s*|\?\?\s*)test\.skip\(\s*['"`]/g;
const TERNARY_RE = /\(\s*[^()?]*\?\s*test\s*:\s*test\.skip\s*\)\s*\(/g;

/** Static count of declared tests (not describe, hooks, step, use or configure; not comment lines). */
export function countTests(src: string): number {
  let n = 0;
  for (const raw of src.split('\n')) {
    if (/^\s*(\/\/|\/\*|\*)/.test(raw)) continue;
    // blank string contents (a quoted `if (a) test(x)` is not a test), then drop a trailing line comment
    const line = raw.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, (m) => (m[0] as string) + (m[0] as string)).replace(/\s\/\/.*$/, '');
    n += [...line.matchAll(TEST_CALL_RE)].length + [...line.matchAll(SKIP_TITLE_RE)].length + [...line.matchAll(TERNARY_RE)].length;
  }
  return n;
}

const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const gitRaw = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const gitOk = (args: string[]): string | undefined => {
  try {
    return git(args);
  } catch {
    return undefined;
  }
};

/** Union of committed-since-base, staged/unstaged and untracked files (renames as delete plus add). */
export function changedFiles(base?: string): string[] {
  const branch = gitOk(['branch', '--show-current']);
  const ref = base ?? (branch === 'main' && gitOk(['rev-parse', '--verify', 'origin/main']) ? 'origin/main' : 'main');
  const mb = gitOk(['merge-base', 'HEAD', ref]) ?? ref;
  // -z: NUL-separated and unquoted, so non-ASCII paths are not C-quoted by git.
  const lines = [
    ...gitRaw(['diff', '--no-renames', '--name-only', '-z', `${mb}...HEAD`]).split('\0'),
    ...gitRaw(['diff', '--no-renames', '--name-only', '-z', 'HEAD']).split('\0'),
    ...gitRaw(['ls-files', '--others', '--exclude-standard', '-z']).split('\0'),
  ];
  return [...new Set(lines.filter(Boolean))].sort();
}


const USAGE = 'tsx tools/ci/touched-specs.ts [--json] [--budget SEC] [--max-tests N] [--base REF]';

/** First unknown flag or stray positional (a value after --budget, --max-tests or --base is allowed), else undefined. */
export function badArg(args: readonly string[]): string | undefined {
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    if (a === '--json') continue;
    if (a === '--budget' || a === '--max-tests' || a === '--base') {
      i++;
      continue;
    }
    return a;
  }
  return undefined;
}

function main(argv: string[]): number {
  const args = argv[0] === '--' ? argv.slice(1) : argv;
  const bad = badArg(args);
  if (bad !== undefined) {
    console.error(`unknown argument: ${bad}\nusage: ${USAGE}`);
    return 2;
  }
  const val = (flag: string): string | undefined => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const rules = loadRules();
  const durations = loadDurations();
  const allSpecs = listSpecs();
  const budgetSec = parsePositive('--budget', val('--budget') ?? rules.budgetSec);
  const maxTests = parsePositive('--max-tests', val('--max-tests') ?? rules.maxTests);
  const changed = changedFiles(val('--base'));
  const sel = selectSpecs(changed, rules, durations, allSpecs, { budgetSec, maxTests, importers: buildImporters(), testsIn: buildTestsIn() });
  process.stderr.write(missingDurationsWarning([...sel.specs, ...sel.deferred], durations));
  const regex = grepFor(sel.noE2e ? [] : sel.specs);
  if (args.includes('--json')) {
    console.log(JSON.stringify({ changed, ...sel, grep: sel.noE2e ? null : regex }, null, 2));
    return 0;
  }
  console.log(`changed files: ${changed.length}`);
  if (sel.noE2e) {
    console.log('no e2e-relevant change: nothing to run');
    return 0;
  }
  console.log(`selection${sel.broad ? ' (broad)' : ''}: @smoke + ${sel.specs.length} specs, ${sel.estTests} tests, est ${sel.estSec} s (budget ${budgetSec} s, max ${maxTests} tests)`);
  for (const s of sel.specs) console.log(`  ${s}  [${sel.reasons[s] as string}]`);
  if (sel.deferred.length) {
    console.log('deferred:');
    for (const s of sel.deferred) console.log(`  ${s}  [${sel.reasons[s] as string}]`);
  }
  if (sel.removed.length) console.log(`removed specs: ${sel.removed.join(', ')}`);
  console.log(`--grep ${regex}`);
  return 0;
}

if (process.argv[1]?.endsWith('touched-specs.ts')) process.exit(main(process.argv.slice(2)));
