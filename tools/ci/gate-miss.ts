/**
 * One shared gate-slot miss count (owner 2026-12-01: pc:greens said 3 missed hours while slo:check said 4 for the same window).
 * A slot is missed when no pass/red verdict served it (a submission without a verdict does not), counted by `gateMisses` in slo-logic.
 * slo:check, pc:greens and the pc-gate MISSED alarm all call `missedGateSlots`; nothing else counts missed hours.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PcRun } from './pc-run';
import { gateMisses, type MainCommit, type SloFacts, type SloParams, type SloTable, type SlotMiss } from './slo-logic';

export interface GateVerdict { sha: string; endedMs: number; verdict: string }
export interface GateMissFacts { nowMs: number; localOffsetMin: number; mainLog: readonly MainCommit[]; verdicts: readonly GateVerdict[] }

/** The ledger writes 'ok' for a pass; slo-logic speaks 'pass'. */
export const normVerdict = (v: string): string => (v === 'ok' ? 'pass' : v);

/** Verdicts of the shared pc-run ledger: finished `gate` rows (gate-fast and e2e rows never serve a slot). */
export const ledgerVerdicts = (rows: readonly PcRun[]): GateVerdict[] =>
  rows.flatMap((r) => (r.kind === 'gate' && r.finishedAt ? [{ sha: r.sha, endedMs: Date.parse(r.finishedAt), verdict: normVerdict(r.verdict) }] : []));

export const loadSloTable = (): SloTable =>
  JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'slo.json'), 'utf8')) as SloTable;

export type MainLogResult = { ok: true; log: MainCommit[] } | { ok: false; error: string };

/** First-parent commits of main with commit time, newest first; `ok:false` when git fails (the log is unknown, not empty). */
export function readMainLogChecked(repo: string): MainLogResult {
  try {
    const out = execFileSync('git', ['log', '--first-parent', '--format=%H %ct', '-n', '600', 'main'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const log = out.split('\n').flatMap((l) => {
      const [sha, ct] = l.split(' ');
      return sha && ct ? [{ sha, ms: Number(ct) * 1000 }] : [];
    });
    return { ok: true, log };
  } catch (e) {
    const err = e as { stderr?: unknown; message?: string };
    const text = (typeof err.stderr === 'string' && err.stderr.trim()) || err.message || 'unknown error';
    return { ok: false, error: text.split('\n')[0] ?? text };
  }
}

/** The log, or undefined when git fails (the log is unknown, not empty); slo:check turns that into a warn finding. */
export const tryReadMainLog = (repo: string): MainCommit[] | undefined => {
  const r = readMainLogChecked(repo);
  return r.ok ? r.log : undefined;
};

/** Same log, empty on git failure; the failure is never silent: one RED line on stderr (callers that can, use readMainLogChecked). */
export function readMainLog(repo: string): MainCommit[] {
  const r = readMainLogChecked(repo);
  if (r.ok) return r.log;
  process.stderr.write(`RED gate-miss: git log failed: ${r.error}\n`);
  return [];
}

/** Consecutive missed gate slots, newest first. */
export function missedGateSlots(f: GateMissFacts, params: SloParams = loadSloTable().params): SlotMiss[] {
  const facts: SloFacts = { nowMs: f.nowMs, localOffsetMin: f.localOffsetMin, mainLog: f.mainLog, verdicts: f.verdicts };
  return gateMisses(facts, params);
}
