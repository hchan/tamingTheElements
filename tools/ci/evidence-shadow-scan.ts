/**
 * Read-only scan for false shadow refusals: counts `evidence (shadow): would refuse` lines in the nightly log per night and how many of
 * those nights still pushed (a push after a would-refuse line is a false refusal), plus the shadow ledger's refuse rows per day.
 * CLI: `tsx tools/ci/evidence-shadow-scan.ts [log] [ledger]` (defaults: ~/Library/Logs/dev.tte.nightly-e2e-collect.log, the shadow jsonl). Exit 0 always.
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defaultShadowPath, parseShadowRows, type ShadowRow } from './evidence-shadow-report';

export interface NightScan { night: string; refusals: number; pushed: boolean }

const REFUSE = 'evidence (shadow): would refuse';
const DATE = /\b(20\d\d-\d\d-\d\d)/;
const PUSHED = /\bpushed [0-9a-f]{7,40} to origin\/main/;

/** Night = the latest ISO date seen on a preceding log line (`unknown` before any). A night is `pushed` when a push line follows one of its refusals. */
export function scanLog(text: string): NightScan[] {
  const nights = new Map<string, NightScan>();
  let date = 'unknown';
  let open: NightScan | undefined;
  for (const l of text.split('\n')) {
    const d = DATE.exec(l);
    if (d?.[1] !== undefined && d[1] !== date) {
      date = d[1];
      open = undefined;
    }
    if (l.includes(REFUSE)) {
      open = nights.get(date) ?? { night: date, refusals: 0, pushed: false };
      open.refusals += 1;
      nights.set(date, open);
    } else if (open !== undefined && PUSHED.test(l)) {
      open.pushed = true;
      open = undefined;
    }
  }
  return [...nights.values()];
}

/** Refuse rows of the ledger per day (`at` prefix). */
export function ledgerRefusals(rows: readonly ShadowRow[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) if (r.verdict === 'refuse') m.set(r.at.slice(0, 10), (m.get(r.at.slice(0, 10)) ?? 0) + 1);
  return m;
}

export function scanReport(nights: readonly NightScan[], ledger: ReadonlyMap<string, number> = new Map()): string[] {
  if (nights.length === 0 && ledger.size === 0) return ['no would-refuse lines'];
  const lines = nights.map((n) => `${n.night}: ${String(n.refusals)} would-refuse, ${n.pushed ? 'PUSHED (false refusal)' : 'not pushed'}`);
  for (const [day, c] of ledger) lines.push(`ledger ${day}: ${String(c)} refuse row(s)`);
  const fr = nights.filter((n) => n.pushed).length;
  lines.push(`${String(nights.length)} night(s) with refusals, ${String(fr)} false refusal night(s)`);
  return lines;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const log = process.argv[2] ?? join(homedir(), 'Library', 'Logs', 'dev.tte.nightly-e2e-collect.log');
  const ledgerPath = process.argv[3] ?? defaultShadowPath();
  const nights = existsSync(log) ? scanLog(readFileSync(log, 'utf8')) : [];
  const ledger = existsSync(ledgerPath) ? ledgerRefusals(parseShadowRows(readFileSync(ledgerPath, 'utf8'))) : new Map<string, number>();
  process.stdout.write(`${scanReport(nights, ledger).join('\n')}\n`);
}
