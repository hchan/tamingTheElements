/**
 * Pure SLO evaluator (plan gate-miss-process, T1). Reads no files and no clock: the CLI (slo-check.ts) feeds in facts.
 * One measured fact per stage: how many consecutive slots were missed. Thresholds come from tools/ci/slo.json (warn 1, breach 2, escalate 3).
 * Gate slots are OS-local clock hours (07:00-22:00 starts); `localOffsetMin` is the OS-minus-Node shift (`osOffsetMin`).
 */
import { hourStartMs, inNightlyWindow, shiftLocal } from './pc-gate-logic';

export type Level = 'ok' | 'warn' | 'breach' | 'escalate';
export const EXIT_OK = 0;
export const EXIT_WARN = 30;
export const EXIT_BREACH = 31;
export const EXIT_ESCALATE = 32;
const HOUR_MS = 3_600_000;
/** How many clock hours back gate slots are looked at. */
const LOOKBACK_H = 72;

export interface SloRow { stage: string; cadence: string; servedBy: string; owner: string; warn: number; breach: number; escalate: number; next: string }
export interface SloParams { maxRunH: number; stuckMin: number; mergeLockMin: number; slotFirstHour: number; slotLastHour: number }
export interface SloTable { params: SloParams; rows: SloRow[] }

export interface MainCommit { sha: string; ms: number }
export interface SloFacts {
  nowMs: number;
  localOffsetMin: number;
  /** Commits on main, any order. */
  mainLog: readonly MainCommit[];
  /** Finished gate:commit verdicts; only pass and red count (not-run, pending and queued never serve a slot). */
  verdicts: readonly { sha: string; endedMs: number; verdict: string }[];
  nightly?: { state: string; startedMs: number } | undefined;
  /** Exit code of `pnpm nightly:diagnose`; undefined = not checked. */
  diagnoseExit?: number | undefined;
  /** Age in ms of a live merge lock; undefined = free. */
  mergeLockHeldMs?: number | undefined;
}
export interface Ack { missed: number; note: string; at: string }
export interface Finding { stage: string; missed: number; level: Level; cause: string; next: string; acked: boolean }

export const levelFor = (missed: number, r: Pick<SloRow, 'warn' | 'breach' | 'escalate'>): Level =>
  missed >= r.escalate ? 'escalate' : missed >= r.breach ? 'breach' : missed >= r.warn ? 'warn' : 'ok';

const pad = (n: number): string => String(n).padStart(2, '0');
/** Newest main commit at or before `ms`. */
const mainAt = (log: readonly MainCommit[], ms: number): string | undefined =>
  log.filter((c) => c.ms <= ms).sort((a, b) => b.ms - a.ms)[0]?.sha;

export interface SlotMiss { slotMs: number; label: string; owed: string }
/**
 * Consecutive missed gate slots ending at the newest closed slot (a slot closes one hour after its start). A slot is owed when main at its
 * start differs from the sha of the newest pass/red verdict before it; only a pass/red verdict that ended inside the slot serves it.
 * A served or not-owed slot ends the streak; night hours have no slots and do not break it. Newest first.
 */
export function gateMisses(f: SloFacts, p: SloParams): SlotMiss[] {
  const pr = f.verdicts.filter((v) => v.verdict === 'pass' || v.verdict === 'red');
  const top = hourStartMs(new Date(f.nowMs), f.localOffsetMin);
  const out: SlotMiss[] = [];
  for (let k = 0; k < LOOKBACK_H; k++) {
    const s = top - k * HOUR_MS;
    if (s + HOUR_MS > f.nowMs) continue;
    const l = shiftLocal(new Date(s), f.localOffsetMin);
    if (l.getHours() < p.slotFirstHour || l.getHours() > p.slotLastHour) continue;
    const owed = mainAt(f.mainLog, s);
    const last = [...pr].filter((v) => v.endedMs < s).sort((a, b) => b.endedMs - a.endedMs)[0];
    if (owed === undefined || last?.sha === owed) break;
    if (pr.some((v) => v.endedMs >= s && v.endedMs < s + HOUR_MS)) break;
    out.push({ slotMs: s, label: `${pad(l.getMonth() + 1)}-${pad(l.getDate())} ${pad(l.getHours())}:00`, owed });
  }
  return out;
}

function gateFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const m = gateMisses(f, t.params);
  const cause = m.length === 0 ? 'every owed slot served'
    : `${String(m.length)} slot(s) without a pass/red verdict (${m.map((x) => x.label).reverse().join(', ')}); main ${m[0]?.owed.slice(0, 9) ?? ''} owed`;
  return { stage: row.stage, missed: m.length, level: levelFor(m.length, row), cause, next: row.next, acked: false };
}

function nightlyFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const n = f.nightly;
  const ageH = n && n.state === 'pending' ? (f.nowMs - n.startedMs) / HOUR_MS : 0;
  const late = n?.state === 'pending' && ageH > t.params.maxRunH && !inNightlyWindow(new Date(f.nowMs), f.localOffsetMin);
  const missed = late ? 1 + Math.floor(ageH / 24) : 0;
  const cause = late ? `nightly pending ${ageH.toFixed(1)} h (limit ${String(t.params.maxRunH)} h by day, collect by 07:00)` : 'collected or within its window';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

function pushFinding(f: SloFacts, row: SloRow): Finding {
  const code = f.diagnoseExit;
  const missed = code === 20 || code === 21 ? 1 : 0;
  const cause = code === 20 ? 'nightly:diagnose exit 20: night NOT PUSHED'
    : code === 21 ? 'nightly:diagnose exit 21: night NOT PUSHED (brief already launched)'
      : code === 22 ? 'nightly:diagnose exit 22: state unknown' : code === undefined ? 'not checked' : 'night pushed or nothing to push';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

function mergeFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const min = f.mergeLockHeldMs === undefined ? 0 : f.mergeLockHeldMs / 60_000;
  const stuck = min > t.params.mergeLockMin;
  const missed = stuck ? row.breach : 0;
  const cause = stuck ? `merge lock held ${String(Math.round(min))} min (limit ${String(t.params.mergeLockMin)})` : 'merge lock free or young';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

/** One finding per table row, acks not yet applied. The lanes row stays unknown until a lane snapshot exists (T4). */
export function evaluate(f: SloFacts, t: SloTable): Finding[] {
  return t.rows.map((row): Finding => {
    switch (row.stage) {
      case 'gate': return gateFinding(f, t, row);
      case 'nightly': return nightlyFinding(f, t, row);
      case 'push': return pushFinding(f, row);
      case 'merge': return mergeFinding(f, t, row);
      default: return { stage: row.stage, missed: 0, level: 'ok', cause: 'unknown (no lane snapshot yet)', next: row.next, acked: false };
    }
  });
}

/** An ack covers the count it was made at; a higher count un-acks. */
export const isAcked = (missed: number, ack: Ack | undefined): boolean => ack !== undefined && missed > 0 && missed <= ack.missed;
export const applyAcks = (fs: readonly Finding[], acks: Readonly<Record<string, Ack>>): Finding[] =>
  fs.map((x) => ({ ...x, acked: isAcked(x.missed, acks[x.stage]) }));

/** Exit code of the worst finding nobody has acked. */
export function exitCodeFor(fs: readonly Finding[]): number {
  const w = fs.filter((x) => !x.acked).map((x) => x.level);
  return w.includes('escalate') ? EXIT_ESCALATE : w.includes('breach') ? EXIT_BREACH : w.includes('warn') ? EXIT_WARN : EXIT_OK;
}

export const drillFinding = (): Finding => ({ stage: 'drill', missed: 2, level: 'breach', cause: 'drill: fake breach', next: 'pnpm slo:check --ack drill "done"', acked: false });
