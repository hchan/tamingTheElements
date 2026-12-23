// `pnpm e2e:flake [--config <file>] [--repeat N] [--grep <re>] [--summary-json <file>] <spec paths...>`: runs Playwright specs N times with
// `--repeat-each` and prints a per-test pass-rate table (JSON reporter), so a flaky test shows as e.g. 4/5 instead of a
// lucky green run. --summary-json writes per-test {key, runs, passes, p50Ms, p90Ms, maxMs, smoke}. Exit code is 1 if any test failed at least once. Retries are forced off so nothing is hidden.
// Use E2E_PORT (main config) to run beside other worktrees. See docs/TESTING.md ("Finding flakes").
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

interface PwResult {
  status: string;
  duration?: number;
}
interface PwTest {
  results: PwResult[];
}
interface PwSpec {
  title: string;
  file: string;
  tags?: string[];
  tests: PwTest[];
}
interface PwSuite {
  specs?: PwSpec[];
  suites?: PwSuite[];
}
interface PwReport {
  suites: PwSuite[];
}

export interface Tally {
  readonly name: string;
  pass: number;
  fail: number;
}

export function tally(report: PwReport): Tally[] {
  const rows = new Map<string, Tally>();
  const walk = (s: PwSuite): void => {
    for (const spec of s.specs ?? []) {
      const name = `${spec.file}: ${spec.title}`;
      const row = rows.get(name) ?? { name, pass: 0, fail: 0 };
      for (const t of spec.tests) {
        for (const r of t.results) {
          if (r.status === 'passed') row.pass++;
          else if (r.status !== 'skipped') row.fail++;
        }
      }
      rows.set(name, row);
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of report.suites) walk(s);
  return [...rows.values()];
}

export interface TestSummary {
  key: string;
  runs: number;
  passes: number;
  p50Ms: number;
  p90Ms: number;
  maxMs: number;
  smoke: boolean;
}

/** Nearest-rank percentile of an ascending list (0 for an empty list). */
function pct(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] as number;
}

/** Per-test run counts and duration percentiles; skipped results are ignored. Keys are `${file}: ${title}`. */
export function summarize(report: PwReport): TestSummary[] {
  const rows = new Map<string, { passes: number; durs: number[]; smoke: boolean }>();
  const walk = (s: PwSuite): void => {
    for (const spec of s.specs ?? []) {
      const key = `${spec.file}: ${spec.title}`;
      const row = rows.get(key) ?? { passes: 0, durs: [], smoke: false };
      row.smoke ||= spec.title.includes('@smoke') || (spec.tags ?? []).some((t) => t.replace(/^@/, '') === 'smoke');
      for (const t of spec.tests) {
        for (const x of t.results) {
          if (x.status === 'skipped') continue;
          if (x.status === 'passed') row.passes++;
          row.durs.push(x.duration ?? 0);
        }
      }
      rows.set(key, row);
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of report.suites) walk(s);
  return [...rows].map(([key, r]) => {
    const d = [...r.durs].sort((a, b) => a - b);
    return { key, runs: d.length, passes: r.passes, p50Ms: pct(d, 50), p90Ms: pct(d, 90), maxMs: d.at(-1) ?? 0, smoke: r.smoke };
  });
}

/**
 * The Playwright JSON report: the file named by PLAYWRIGHT_JSON_OUTPUT_NAME, else the JSON the reporter wrote to stdout
 * (it does that when the file name is not honoured, e.g. a relative name resolved against another config dir).
 */
/** The JSON object in text that may have list-reporter lines before it (the PC router merges reporters into stdout). */
export function extractJson(text: string): string {
  const lead = text.length - text.trimStart().length;
  const at = text.charAt(lead) === '{' ? lead : text.search(/^\{\s*$/m);
  if (at < 0) return text;
  const tail = text.slice(at);
  const end = matchingBrace(tail);
  if (end < 0 || tail.slice(end + 1).trim() === '') return at === lead ? text : tail;
  return tail.slice(0, end + 1);
}

/** Index of the brace closing the object that opens at index 0 (depth tracked, strings respected); -1 when unbalanced. */
function matchingBrace(s: string): number {
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return -1;
}

export function loadReport(read: (f: string) => string, file: string, stdout: string): PwReport {
  const attempts: string[] = [];
  for (const get of [() => read(file), () => extractJson(stdout)]) {
    try {
      const rep = JSON.parse(get()) as PwReport;
      if (Array.isArray(rep.suites)) return rep;
      attempts.push('no suites');
    } catch (e) {
      attempts.push((e as Error).message);
    }
  }
  throw new Error(`no JSON report produced (${attempts.join('; ')})`);
}

export function formatTable(rows: readonly Tally[]): string {
  const lines = rows.map((r) => {
    const n = r.pass + r.fail;
    const pct = n === 0 ? 'n/a' : `${((100 * r.pass) / n).toFixed(0)}%`;
    return `${r.fail === 0 ? 'ok   ' : 'FLAKY'} ${String(r.pass)}/${String(n)} ${pct.padStart(4)}  ${r.name}`;
  });
  return lines.join('\n');
}

export interface FlakeArgs {
  repeat: number;
  summaryJson: string | undefined;
  pass: string[];
}

function parseRepeat(v: string): number {
  const n = /^\d+$/.test(v) ? Number(v) : 0;
  if (!Number.isSafeInteger(n) || n < 1) throw new Error('--repeat needs a positive integer');
  return n;
}

/** Parses argv (after the script name); throws when a value flag is missing its value or is followed by another `--flag`. */
export function parseArgs(argv: readonly string[]): FlakeArgs {
  let repeat = 5;
  const pass: string[] = [];
  let summaryJson: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a.startsWith('--repeat=')) repeat = parseRepeat(a.slice('--repeat='.length));
    else if (a === '--repeat' || a === '--summary-json') {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(a === '--repeat' ? '--repeat needs a positive integer' : '--summary-json needs a file');
      if (a === '--repeat') repeat = parseRepeat(v);
      else summaryJson = v;
    } else pass.push(a);
  }
  return { repeat, summaryJson, pass };
}

/** One-line failure text when Playwright produced no report (e.g. it rejected an unknown option); no stack trace. */
export function noReportLine(message: string, r: { error?: Error | undefined; status: number | null; signal: string | null; stdout?: Buffer | string | null | undefined }): string {
  const head = JSON.stringify((r.stdout?.toString() ?? '').slice(0, 200));
  return `e2e-flake: ${message}; playwright exited with status ${String(r.status)}, signal ${String(r.signal)}, spawn error: ${r.error?.message ?? 'none'}; stdout head: ${head}`;
}

/**
 * Env that points Playwright's JSON reporter at `out`. PLAYWRIGHT_JSON_OUTPUT_FILE beats ..._OUTPUT_NAME in Playwright, and the PC job
 * exports it (results.json), so setting only the NAME sent the report elsewhere and a green 100-pass PC run ended "no JSON report" exit 2.
 */
export function reportEnv(env: NodeJS.ProcessEnv, out: string): NodeJS.ProcessEnv {
  return { ...env, PLAYWRIGHT_JSON_OUTPUT_FILE: out, PLAYWRIGHT_JSON_OUTPUT_NAME: out };
}

function main(): void {
  let parsed: FlakeArgs;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (e) {
    process.stderr.write(`e2e-flake: ${(e as Error).message}\n`);
    process.exit(2);
  }
  const { repeat, summaryJson, pass } = parsed;
  const dir = process.env['TTE_RESULTS'] ?? '.scratch/e2e-flake';
  mkdirSync(dir, { recursive: true });
  const out = resolve(dir, `e2e-flake-${String(Date.now())}.json`);
  const r = spawnSync(
    'corepack',
    ['pnpm', 'exec', 'playwright', 'test', `--repeat-each=${String(repeat)}`, '--retries=0', '--reporter=json', ...pass],
    { stdio: ['inherit', 'pipe', 'inherit'], env: reportEnv(process.env, out), maxBuffer: 1 << 28 },
  );
  let report: PwReport;
  try {
    report = loadReport((f) => readFileSync(f, 'utf8'), out, r.stdout?.toString() ?? '');
  } catch (e) {
    process.stdout.write(r.stdout ?? '');
    process.stderr.write(`${noReportLine((e as Error).message, r)}\n`);
    process.exit(2);
  }
  const rows = tally(report);
  if (summaryJson) {
    mkdirSync(dirname(summaryJson), { recursive: true });
    writeFileSync(summaryJson, `${JSON.stringify(summarize(report), null, 2)}\n`);
  }
  process.stdout.write(`${formatTable(rows)}\n(${String(repeat)} repeats each; raw report: ${out})\n`);
  process.exit(rows.some((x) => x.fail > 0) || r.status !== 0 ? 1 : 0);
}

if (process.argv[1]?.endsWith('e2e-flake.ts')) main();
