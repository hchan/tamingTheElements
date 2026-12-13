/**
 * Per-spec timing table from a Playwright `results.json` (slowest first, with share of the run).
 *   corepack pnpm exec tsx tools/ci/e2e-slowest.ts --from <results.json> [--top 15]
 * Read-only; `e2e:durations` is the one that records the committed numbers.
 */
import { readFileSync } from 'node:fs';
import { flagValue } from './flag-arg';
import { summarize, type PwResults } from './e2e-durations';
import type { Durations } from './touched-specs';

/** Markdown table of the `top` slowest specs: seconds, tests, seconds per test and percent of the total. */
export function renderSlowest(d: Durations, top = 15): string {
  const rows = Object.entries(d.specs).sort((a, b) => b[1].sec - a[1].sec || a[0].localeCompare(b[0]));
  const total = rows.reduce((a, [, v]) => a + v.sec, 0);
  const pct = (s: number): string => (total > 0 ? ((100 * s) / total).toFixed(1) : '0.0');
  const lines = ['| Spec | s | Tests | s/test | % of run |', '|---|---|---|---|---|'];
  for (const [spec, v] of rows.slice(0, top)) {
    lines.push(`| ${spec} | ${v.sec} | ${v.tests} | ${(v.sec / Math.max(v.tests, 1)).toFixed(1)} | ${pct(v.sec)} |`);
  }
  const shown = rows.slice(0, top).reduce((a, [, v]) => a + v.sec, 0);
  lines.push('', `Total ${total} s over ${rows.length} specs; the top ${Math.min(top, rows.length)} are ${pct(shown)}%.`);
  return lines.join('\n');
}

/** The `--top` value when it is a finite positive integer, else 15 (a missing or bad value never empties the table). */
export function parseTop(argv: string[]): number {
  const i = argv.indexOf('--top');
  const v = i >= 0 ? argv[i + 1] : undefined;
  const n = v !== undefined && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 ? n : 15;
}

/** The `--from` results path (`--from p` or `--from=p`); undefined when missing or when the next token is another flag. */
export function parseFrom(argv: string[]): string | undefined {
  const v = flagValue(argv, '--from');
  return v ? v : undefined;
}

function main(argv: string[]): number {
  const from = parseFrom(argv);
  if (!from) {
    console.error('usage: e2e-slowest.ts --from <results.json> [--top N]');
    return 2;
  }
  let res: PwResults;
  try {
    res = JSON.parse(readFileSync(from, 'utf8')) as PwResults;
  } catch (e) {
    console.error(`e2e-slowest: cannot read ${from}: ${e instanceof Error ? e.message : String(e)}`);
    return 2;
  }
  console.log(renderSlowest(summarize(res, { source: from, sha: '', recordedAt: '' }), parseTop(argv)));
  return 0;
}

if (process.argv[1]?.endsWith('e2e-slowest.ts')) process.exit(main(process.argv.slice(2)));
