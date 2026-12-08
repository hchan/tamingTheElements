// Nightly fix loop: daytime PC gate reds from the run ledger (pc-runs.jsonl) become work items, once per runId. Pure reads of the ledger plus one small taken-file next to it; no git, no clock.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';
import type { PcRun } from './pc-run';
import { loadLedger, pcRows, readMode, unavailableLine } from './nightly-push-source';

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

/** Legacy open PC reds, plus (unless TTE_PUSH_READ_LEGACY=1 or the ledger is unavailable) ledger-only open PC reds by runId. */
function mergeLedgerReds(statusDir: string, legacy: readonly PcRun[], env: Readonly<Record<string, string | undefined>>): PcRun[] {
  const open = openGateReds(legacy);
  if (readMode(env) === 'legacy') return open;
  const l = loadLedger(statusDir);
  if (!l.ok) { process.stderr.write(`${unavailableLine(l.why)}\n`); return open; }
  const known = new Set(legacy.map((r) => r.runId));
  const out = [...open];
  const folded = new Map(l.runs.map((r) => [r.runId, r] as const));
  for (const r of pcRows([], l).projected) {
    if (known.has(r.runId) || r.machine !== 'pc' || (r.kind !== 'gate' && r.kind !== 'gate-fast') || r.verdict !== 'red' || r.resolvedBy) continue;
    const f = folded.get(r.runId);
    process.stderr.write(`push source: gate red ${r.runId} only in ledger\n`);
    out.push({
      runId: r.runId, kind: r.kind, sha: r.sha, lastGreenSha: null, suspect: { from: null, to: r.sha, count: 0 }, machine: 'pc', verdict: 'red',
      code: f?.code ?? 1, failing: [...(f?.failing ?? [])], logPath: f?.logRef ?? null, stage: null, next: 'fix', finishedAt: r.finishedAt ?? '',
    } as PcRun);
  }
  return out;
}

/** Reads the taken set. A torn or non-array file is reported on stderr and copied aside as `<file>.corrupt-<stamp>` before any rewrite; it then reads as empty. */
export function readTaken(statusDir: string, stamp = 'unknown'): GateRedItem[] {
  const f = join(statusDir, GATE_REDS_FILE);
  if (!existsSync(f)) return [];
  let why = '';
  try {
    const j = JSON.parse(readFileSync(f, 'utf8')) as unknown;
    if (Array.isArray(j)) return (j as GateRedItem[]).filter((i) => typeof i.runId === 'string');
    why = 'not an array';
  } catch (e) {
    why = e instanceof Error ? e.message : 'unparseable';
  }
  const aside = `${f}.corrupt-${stamp.replace(/[^0-9A-Za-z-]/g, '')}`;
  try { copyFileSync(f, aside); } catch { /* best effort; the stderr line still names the file */ }
  process.stderr.write(`taken file unreadable (${why}): ${f}; copied to ${aside}, reading as empty\n`);
  return [];
}

/** The open gate reds not taken before (by runId); records them as taken, so a second call returns none. */
export function takeGateReds(statusDir: string, nowIso: string, env: Readonly<Record<string, string | undefined>> = process.env): GateRedItem[] {
  const taken = readTaken(statusDir, nowIso);
  const seen = new Set(taken.map((i) => i.runId));
  const fresh: GateRedItem[] = [];
  const legacy = readLedger(join(statusDir, LEDGER_FILE));
  for (const r of mergeLedgerReds(statusDir, legacy, env)) {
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
