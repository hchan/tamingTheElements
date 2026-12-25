/** Test counting and lane choice for the e2e router; split out of e2e-route.ts, which re-exports the public names. */
import { spawnSync } from 'node:child_process';
import type { LaneName } from './pc-job';
import type { Parsed } from './e2e-route-args';

const CONFIG: Record<'pages', string> = { pages: 'playwright.pages.config.ts' };
const LANE_TEST_LIMIT = 150;
/** Generous per-spec-file test count used only when Playwright cannot count (estimate). */
const SPEC_TESTS_ESTIMATE = 15;

/** The Playwright (or flake) argv for a kind, without the leading `playwright test`. */
export function kindArgs(p: Parsed): string[] {
  // The router's --retries goes to Playwright too: the job env does not reach the pages config or a Mac run.
  const rest = p.retries === undefined ? p.rest : [`--retries=${String(p.retries)}`, ...p.rest];
  if (p.kind === 'smoke') return ['--grep', '@smoke', ...rest];
  if (p.kind === 'pages') return ['--config', CONFIG[p.kind], ...rest];
  return rest;
}

/** Strip router-irrelevant flags and ask Playwright how many tests the filters select (no browser). */
export type Counter = (args: readonly string[]) => number | undefined;
export const realCount: Counter = (args) => {
  const r = spawnSync('corepack', ['pnpm', 'exec', 'playwright', 'test', '--list', '--reporter=list', ...args], { encoding: 'utf8' });
  const m = /Total: (\d+) tests?/.exec(r.stdout);
  return m ? Number(m[1]) : undefined;
};
export function repeatOf(args: readonly string[]): number {
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    const m = /^--repeat(?:-each)?=(\d+)$/.exec(a);
    const v = m ? m[1] : a === '--repeat' || a === '--repeat-each' ? args[i + 1] : undefined;
    if (v !== undefined && /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) && Number(v) > 0) return Number(v);
  }
  return 1;
}
/** Drop flags (with their value) from an argv: `--name v` and `--name=v`. */
export function dropFlags(args: readonly string[], names: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i] as string;
    if (names.includes(a)) i++;
    else if (!names.some((n) => a.startsWith(`${n}=`))) out.push(a);
  }
  return out;
}
/** Tests the filters select times the repeat count; undefined when Playwright cannot say. */
export function testsOf(p: Parsed, count: Counter): number | undefined {
  if (p.kind === 'vitest-browser') return undefined; // Playwright cannot count vitest tests; the lane is fixed
  const base = kindArgs(p);
  const n = count(p.kind === 'flake' ? dropFlags(base, ['--repeat', '--summary-json']) : dropFlags(base, ['--repeat-each']));
  return n === undefined ? undefined : n * repeatOf(base);
}
/** An argv token naming one spec file, with an optional `:LINE[:COL]` suffix. */
export const SPEC_FILE = /\.(spec|test)\.[cm]?[jt]sx?(:\d+){0,2}$/;
export function pickLane(p: Parsed, count: Counter): LaneName {
  if (p.kind === 'vitest-browser') return 'short';
  if (p.lane) return p.lane;
  if (p.full) return 'full';
  const n = testsOf(p, count);
  if (n === undefined) {
    // Counting failed: named spec files bound the run (never the full lane for a small named run), only an unbounded run is full.
    const files = p.rest.filter((a) => SPEC_FILE.test(a)).length;
    return files > 0 && files * repeatOf(kindArgs(p)) <= LANE_TEST_LIMIT / SPEC_TESTS_ESTIMATE ? 'short' : 'full';
  }
  return n > LANE_TEST_LIMIT ? 'full' : 'short';
}
