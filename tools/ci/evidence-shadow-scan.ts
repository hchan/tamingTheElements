/**
 * Read-only scan for false shadow refusals: counts `evidence (shadow): would refuse` lines in the nightly log per night and how many of
 * those nights still pushed (a push after a would-refuse line is a false refusal), plus the shadow ledger's refuse rows per day.
 * CLI: `tsx tools/ci/evidence-shadow-scan.ts [log] [ledger]` (defaults: ~/Library/Logs/dev.tte.nightly-e2e-collect.log, the shadow jsonl). Exit 0 always.
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defaultShadowPath, parseShadowRows, pathArgsOrExit, type ShadowRow } from './evidence-shadow-report';

export interface NightScan { night: string; refusals: number; pushed: boolean }

const SHADOW = 'evidence (shadow):';
const REFUSE = 'evidence (shadow): would refuse';
const DATE = /\b(20\d\d-\d\d-\d\d)/;
const PUSHED = /\bpushed [0-9a-f]{7,40} to origin\/main/;

/** Night = the latest ISO date seen on a preceding log line (`unknown` before any). A night is `pushed` when a push line follows one of its refusals. */
export function scanLog(text: string): NightScan[] {
  return scanLogCounted(text).nights;
}

/** Like `scanLog`, also counting every shadow line (allow, refuse, unavailable) so an empty scan can be told from a vacuous one. */
export function scanLogCounted(text: string): { nights: NightScan[]; shadowLines: number } {
  let shadowLines = 0;
  const nights = new Map<string, NightScan>();
  let date = 'unknown';
  let open: NightScan | undefined;
  for (const l of text.split('\n')) {
    const d = DATE.exec(l);
    if (d?.[1] !== undefined && d[1] !== date) {
      date = d[1];
      open = undefined;
    }
    if (l.includes(SHADOW)) shadowLines += 1;
    if (l.includes(REFUSE)) {
      open = nights.get(date) ?? { night: date, refusals: 0, pushed: false };
      open.refusals += 1;
      nights.set(date, open);
    } else if (open !== undefined && PUSHED.test(l)) {
      open.pushed = true;
      open = undefined;
    }
  }
  return { nights: [...nights.values()], shadowLines };
}

/** Refuse rows of the ledger per day (`at` prefix). */
export function ledgerRefusals(rows: readonly ShadowRow[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) if (r.verdict === 'refuse') m.set(r.at.slice(0, 10), (m.get(r.at.slice(0, 10)) ?? 0) + 1);
  return m;
}

/** What the scan could see: shadow log lines, ledger rows (-1 = ledger file absent). */
export interface ScanInput { shadowLines: number; ledgerRows: number }

export function scanReport(nights: readonly NightScan[], ledger: ReadonlyMap<string, number>, input: ScanInput): string[] {
  if (nights.length === 0 && ledger.size === 0) {
    if (input.shadowLines === 0 && input.ledgerRows <= 0) {
      return [`vacuous: 0 shadow lines, ledger ${input.ledgerRows < 0 ? 'absent' : '0 rows'}`];
    }
    return ['no would-refuse lines'];
  }
  const lines = nights.map((n) => `${n.night}: ${String(n.refusals)} would-refuse, ${n.pushed ? 'PUSHED (false refusal)' : 'not pushed'}`);
  for (const [day, c] of ledger) lines.push(`ledger ${day}: ${String(c)} refuse row(s)`);
  const fr = nights.filter((n) => n.pushed).length;
  lines.push(`${String(nights.length)} night(s) with refusals, ${String(fr)} false refusal night(s)`);
  return lines;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const USAGE = 'tsx tools/ci/evidence-shadow-scan.ts [log] [shadow.jsonl]';
  const [logArg, ledgerArg] = pathArgsOrExit(process.argv.slice(2), 2, USAGE);
  const log = logArg ?? join(homedir(), 'Library', 'Logs', 'dev.tte.nightly-e2e-collect.log');
  const ledgerPath = ledgerArg ?? defaultShadowPath();
  const { nights, shadowLines } = existsSync(log) ? scanLogCounted(readFileSync(log, 'utf8')) : { nights: [], shadowLines: 0 };
  const rows = existsSync(ledgerPath) ? parseShadowRows(readFileSync(ledgerPath, 'utf8')) : undefined;
  const ledger = rows === undefined ? new Map<string, number>() : ledgerRefusals(rows);
  process.stdout.write(`${scanReport(nights, ledger, { shadowLines, ledgerRows: rows?.length ?? -1 }).join('\n')}\n`);
}
