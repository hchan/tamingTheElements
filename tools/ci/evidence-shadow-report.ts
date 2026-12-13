/**
 * Report on `evidence-shadow.jsonl` (written by the pusher beside the evidence ledger): one line per shadow verdict and a summary.
 * CLI: `tsx tools/ci/evidence-shadow-report.ts [path]` (default `<git common dir>/tte-gate/evidence-shadow.jsonl`). Exit 0 always.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface ShadowRow { at: string; sha: string; tree: string; verdict: string; reasons: string[]; bound: boolean }

/** Parses jsonl text; malformed lines are skipped. */
export function parseShadowRows(text: string): ShadowRow[] {
  const rows: ShadowRow[] = [];
  for (const l of text.split('\n')) {
    if (l.trim() === '') continue;
    try {
      const r = JSON.parse(l) as Partial<ShadowRow>;
      if (typeof r.verdict === 'string' && typeof r.sha === 'string') {
        rows.push({ at: String(r.at ?? ''), sha: r.sha, tree: String(r.tree ?? ''), verdict: r.verdict, reasons: Array.isArray(r.reasons) ? r.reasons.map(String) : [], bound: r.bound === true });
      }
    } catch {
      /* skip a torn line */
    }
  }
  return rows;
}

/** One line per row, then `N rows, A allow, R refuse, U unknown/unavailable; last at ...`. */
export function shadowReport(rows: readonly ShadowRow[]): string[] {
  if (rows.length === 0) return ['no shadow rows yet'];
  const lines = rows.map((r) => `${r.at} ${r.sha.slice(0, 7)} ${r.verdict}${r.bound ? ' (bound)' : ''}${r.reasons.length > 0 ? `: ${r.reasons.join('; ')}` : ''}`);
  const n = (v: string): number => rows.filter((r) => r.verdict === v).length;
  const u = rows.filter((r) => r.verdict === 'unknown' || r.verdict === 'unavailable').length;
  lines.push(`${String(rows.length)} rows, ${String(n('allow'))} allow, ${String(n('refuse'))} refuse, ${String(u)} unknown/unavailable; last at ${rows[rows.length - 1]?.at ?? ''}`);
  return lines;
}

export function reportFile(path: string): string[] {
  return existsSync(path) ? shadowReport(parseShadowRows(readFileSync(path, 'utf8'))) : ['no shadow rows yet'];
}

export function defaultShadowPath(): string {
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' });
  return join(resolve(r.stdout.trim() === '' ? '.git' : r.stdout.trim()), 'tte-gate', 'evidence-shadow.jsonl');
}

/** Optional positional paths only: any `-flag` or more than `max` arguments prints usage and exits 2. */
export function pathArgsOrExit(argv: readonly string[], max: number, usage: string): string[] {
  if (argv.length > max || argv.some((a) => a.startsWith('-'))) {
    console.error(`usage: ${usage}`);
    process.exit(2);
  }
  return [...argv];
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [path] = pathArgsOrExit(process.argv.slice(2), 1, 'tsx tools/ci/evidence-shadow-report.ts [shadow.jsonl]');
  process.stdout.write(`${reportFile(path ?? defaultShadowPath()).join('\n')}\n`);
}
