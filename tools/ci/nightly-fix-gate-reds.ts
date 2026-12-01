// Nightly fix loop: daytime PC gate reds from the run ledger (pc-runs.jsonl) become work items, once per runId. Pure reads of the ledger plus one small taken-file next to it; no git, no clock.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';
import type { PcRun } from './pc-run';

export const GATE_REDS_FILE = 'nightly-fix-gate-reds.json';

/** One gate red as a fix work item: the runId, the failing file:line list and the suspect range. */
export interface GateRedItem {
  readonly runId: string;
  readonly sha: string;
  readonly failing: readonly string[];
  readonly suspect: PcRun['suspect'];
  readonly logPath: string | null;
  readonly takenAt: string;
}

/** Gate (or gate-fast) rows that are red and not resolved. Mac rows (and any non-PC machine) are not fix items; rows without a machine count (legacy). */
export const openGateReds = (rows: readonly PcRun[]): PcRun[] => rows.filter((r) => (r.kind === 'gate' || r.kind === 'gate-fast') && r.verdict === 'red' && !r.resolvedBy && (!r.machine || r.machine === 'pc'));

export function readTaken(statusDir: string): GateRedItem[] {
  const f = join(statusDir, GATE_REDS_FILE);
  if (!existsSync(f)) return [];
  try {
    const j = JSON.parse(readFileSync(f, 'utf8')) as unknown;
    return Array.isArray(j) ? (j as GateRedItem[]).filter((i) => typeof i.runId === 'string') : [];
  } catch {
    return [];
  }
}

/** The open gate reds not taken before (by runId); records them as taken, so a second call returns none. */
export function takeGateReds(statusDir: string, nowIso: string): GateRedItem[] {
  const taken = readTaken(statusDir);
  const seen = new Set(taken.map((i) => i.runId));
  const fresh: GateRedItem[] = [];
  for (const r of openGateReds(readLedger(join(statusDir, LEDGER_FILE)))) {
    if (seen.has(r.runId)) continue;
    seen.add(r.runId);
    fresh.push({ runId: r.runId, sha: r.sha, failing: r.failing, suspect: r.suspect, logPath: r.logPath, takenAt: nowIso });
  }
  if (fresh.length) {
    mkdirSync(statusDir, { recursive: true });
    writeFileSync(join(statusDir, GATE_REDS_FILE), `${JSON.stringify([...taken, ...fresh], null, 2)}\n`);
  }
  return fresh;
}

export const gateRedLine = (i: GateRedItem): string => `gate red ${i.runId} at ${i.sha.slice(0, 7)} (suspect ${(i.suspect.from ?? '?').slice(0, 7)}..${i.suspect.to.slice(0, 7)}, ${String(i.suspect.count)} commit(s)): ${i.failing.join(', ') || 'no failing list'}${i.logPath ? `; log ${i.logPath}` : ''}`;
