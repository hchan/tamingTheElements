/**
 * Note on the 02:00 push status: what the PC gate (`pc:gate`, tte-gate/pc-gate-status.json) says about the pushed sha next to the Mac
 * `gate:commit` verdict. NOTE ONLY: nothing here changes what is pushed or blocked (owner-approved; a block is a later, separate decision).
 * Tolerant: a missing, corrupt or odd status file gives `no-pc-verdict`, never a throw; the PC is never probed. Every string goes
 * through redact(). The file holds only the latest PC sha, so older verdicts are not known here; `shaMatch` records how often the PC
 * tested the pushed sha at all (exact / ancestor / none). `freeze.on` is reported but never used as a trigger (it also turns on from age).
 * Tests: tests/repo/nightly-pc-gate.test.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PcGateStatus } from './pc-gate-logic';
import { redact } from './redact';

export type MacVerdict = 'green' | 'red' | 'unknown';
export type ShaMatch = 'exact' | 'ancestor' | 'none';
export type PcView = 'pc-green' | 'pc-red-same' | 'pc-red-ancestor' | 'no-verdict';
export type PcLabel = 'mac-only-red' | 'pc-only-red' | 'pc-red-ancestor' | 'agree-green' | 'agree-red' | 'no-pc-verdict' | 'no-mac-verdict';
/** `isAncestor(a, b)`: a is an ancestor of b. Absent: only an exact sha match counts. */
export type IsAncestor = (a: string, b: string) => boolean;

/** The subset of the stored PC status read here (extra fields of pc-gate.ts StoredStatus are optional and checked). */
export type PcFileStatus = Partial<PcGateStatus> & { updatedAt?: string; failure?: { stage?: string | null } | null };

export interface PcGateNote {
  readonly label: PcLabel;
  readonly view: PcView;
  /** Why there is no verdict (view 'no-verdict' only). */
  readonly reason?: string;
  readonly shaMatch: ShaMatch;
  readonly state: string | null;
  /** The sha the PC last tested, 7 chars. */
  readonly pcSha: string | null;
  /** First red of the current PC red streak, 7 chars (red only). */
  readonly firstRedSha?: string;
  /** The PC stage that went red (lint, e2e, ...) when the status carries it. */
  readonly stage?: string;
  readonly failing: readonly string[];
  readonly freeze: { readonly on: boolean; readonly reason: string; readonly stale: boolean };
  readonly ageMin: number | null;
}

export const PC_FAILING_MAX = 5;
/** A freeze older than this (no status write for 12 h) is flagged stale; the nightly window has no ticks, so 2 ticks would always trip. */
export const FREEZE_STALE_MS = 12 * 60 * 60_000;

const clean = (s: string): string => redact(s).replace(/\s+/g, ' ').trim().slice(0, 200);
const short = (s: string | null | undefined): string | null => (typeof s === 'string' && s !== '' ? s.slice(0, 7) : null);

function shaMatchOf(pc: string | null | undefined, sha: string, isAncestor?: IsAncestor): ShaMatch {
  if (!pc || !sha) return 'none';
  if (pc === sha) return 'exact';
  return isAncestor?.(pc, sha) ? 'ancestor' : 'none';
}

/** Label from the PC view and the Mac verdict. Pure. */
export function pcLabel(view: PcView, mac: MacVerdict): PcLabel {
  if (view === 'no-verdict') return 'no-pc-verdict';
  if (mac === 'unknown') return 'no-mac-verdict';
  if (view === 'pc-green') return mac === 'red' ? 'mac-only-red' : 'agree-green';
  if (view === 'pc-red-ancestor') return 'pc-red-ancestor';
  return mac === 'red' ? 'agree-red' : 'pc-only-red';
}

/**
 * The PC gate as seen from `sha` (the pushed sha). Only state pass/red count (not-run, unreachable, pending and a missing file are
 * no verdict, and `failed` is never read for them: a not-run keeps the old list). A verdict counts for an exact sha or, for a red,
 * an ancestor of `sha` (red long ago: likely fixed). Pure given `isAncestor`.
 */
export function pcGateView(status: PcFileStatus | undefined, sha: string, mac: MacVerdict, isAncestor?: IsAncestor, now: Date = new Date(0)): PcGateNote {
  const empty = { shaMatch: 'none' as const, state: null, pcSha: null, failing: [] as string[], freeze: { on: false, reason: '', stale: false }, ageMin: null };
  const none = (reason: string, extra: Partial<PcGateNote> = {}): PcGateNote => ({ ...empty, ...extra, label: 'no-pc-verdict', view: 'no-verdict', reason });
  if (!status) return none('no pc-gate status');
  const state = typeof status.state === 'string' ? status.state : null;
  const updated = status.updatedAt ? Date.parse(status.updatedAt) : NaN;
  const ageMin = Number.isNaN(updated) ? null : Math.max(0, Math.round((now.getTime() - updated) / 60_000));
  const fOn = status.freeze?.on === true;
  const freeze = { on: fOn, reason: clean(String(status.freeze?.reason ?? '')), stale: fOn && (ageMin === null || ageMin * 60_000 > FREEZE_STALE_MS) };
  const base = { state, pcSha: short(status.sha), freeze, ageMin };
  if (state !== 'pass' && state !== 'red') return none(`PC state ${state ?? 'unknown'} is not a verdict`, base);
  const match = shaMatchOf(status.sha, sha, isAncestor);
  if (state === 'pass') {
    if (match === 'exact') return { ...base, shaMatch: match, view: 'pc-green', label: pcLabel('pc-green', mac), failing: [] };
    return none(match === 'ancestor' ? 'PC green only at an ancestor' : 'PC verdict is for another sha', { ...base, shaMatch: match });
  }
  if (match === 'none') return none('PC red is for another sha', { ...base, shaMatch: match });
  const view: PcView = match === 'exact' ? 'pc-red-same' : 'pc-red-ancestor';
  const failing = (Array.isArray(status.failed) ? status.failed : []).filter((f) => typeof f === 'string').slice(0, PC_FAILING_MAX).map(clean);
  const first = short(status.firstRedSha);
  const stage = typeof status.failure?.stage === 'string' ? clean(status.failure.stage) : '';
  return { ...base, shaMatch: match, view, label: pcLabel(view, mac), failing, ...(first ? { firstRedSha: first } : {}), ...(stage ? { stage } : {}) };
}

/** Read the PC status file; undefined when missing or corrupt. Never throws, never probes the PC. */
export function readPcGateFile(statusDir: string): PcFileStatus | undefined {
  try {
    const v = JSON.parse(readFileSync(join(statusDir, 'pc-gate-status.json'), 'utf8')) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as PcFileStatus) : undefined;
  } catch {
    return undefined;
  }
}

/** Read the file and build the note; any failure (including a throwing `isAncestor`) falls back to no-pc-verdict. Never throws. */
export function pcGateNote(statusDir: string, sha: string, mac: MacVerdict, isAncestor?: IsAncestor, now: Date = new Date()): PcGateNote {
  try {
    return pcGateView(readPcGateFile(statusDir), sha, mac, isAncestor, now);
  } catch {
    return { label: 'no-pc-verdict', view: 'no-verdict', reason: 'PC gate note failed', shaMatch: 'none', state: null, pcSha: null, failing: [], freeze: { on: false, reason: '', stale: false }, ageMin: null };
  }
}

/** One report line for describePush. */
export function describePcGate(n: PcGateNote | undefined): string[] {
  if (!n) return [];
  const bits = [n.pcSha ? `PC tested ${n.pcSha} (${n.shaMatch})` : '', n.reason ?? '', n.stage ? `stage ${n.stage}` : '', n.firstRedSha ? `red since ${n.firstRedSha}` : '',
    n.failing.length ? `failing: ${n.failing.join(', ')}` : '', n.freeze.on ? `freeze on (${n.freeze.reason || 'no reason'}${n.freeze.stale ? ', stale' : ''})` : '', n.ageMin !== null ? `status ${String(n.ageMin)} min old` : ''].filter(Boolean);
  return [`  pc gate note: ${n.label}${bits.length ? ` - ${bits.join('; ')}` : ''}`];
}

/**
 * D2 (coordinator, 2026-11-30): the redClass verdicts that do NOT block the 02:00 push, so a flaky PC red cannot stall a night.
 * The ledger row has no class; the class is read from the status file (latest PC sha only), so an older flaky red blocks until
 * a later green resolves it.
 */
export const PUSH_EXEMPT_RED_CLASSES: readonly string[] = ['flaky'];

export interface PushBlockRow { readonly kind: string; readonly verdict: string; readonly sha: string; readonly runId: string; readonly resolvedBy?: string; readonly machine?: string; /** Per-row exemption (ledger rows): an exempt class skips this row only, not the whole sha. */ readonly redClass?: string }

/** Owner default (2026-12-01): only PC rows (or legacy rows without a machine field) count; Mac gate rows never block or clear. */
const isPcRow = (r: { readonly machine?: string }): boolean => r.machine === undefined || r.machine === 'pc';

/**
 * Reasons not to push: open (no resolvedBy, no later green gate row at a descendant inside the push) gate reds in the ledger whose
 * sha is in the push range (ancestor of `tested`, not of origin/main) and is not exempt. Pure given `isAncestor`; empty means push.
 */
export function pcGateRedBlockers(allRows: readonly PushBlockRow[], tested: string, isAncestor: IsAncestor, exemptShas: ReadonlySet<string> = new Set()): string[] {
  const rows = allRows.filter(isPcRow);
  const within = (s: string): boolean => s === tested || isAncestor(s, tested);
  const greens = rows.filter((r) => r.kind.startsWith('gate') && r.verdict === 'ok' && within(r.sha));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (!r.kind.startsWith('gate') || r.verdict !== 'red' || r.resolvedBy || r.sha === '' || seen.has(r.sha)) continue;
    if (r.redClass !== undefined && PUSH_EXEMPT_RED_CLASSES.includes(r.redClass)) continue;
    if (exemptShas.has(r.sha) || !within(r.sha) || isAncestor(r.sha, 'origin/main')) continue;
    if (greens.some((g) => g.sha !== r.sha && isAncestor(r.sha, g.sha))) continue;
    seen.add(r.sha);
    out.push(`open PC gate red ${r.sha.slice(0, 7)} (run ${r.runId}) is in the push range and not flaky; no push until a green gate follows it`);
  }
  return out;
}

/** Matches the blocker text built by pcGateRedBlockers; group 1 is the 7-char red sha. */
export const OPEN_RED_BLOCKER_RE = /^open PC gate red ([0-9a-f]{7}) /;

/**
 * Stored blocker lines (nightly-fix/push status files, written at run time) go stale when a PC green lands later. Drops every
 * "open PC gate red <sha7>" line whose red now has a green PC gate row at a descendant (any time, not only inside the push range).
 * Other lines pass through. Pure given `isAncestor`; `rows` as for pcGateRedBlockers.
 */
export function dropSupersededRedBlockers(blockers: readonly string[], rows: readonly PushBlockRow[], isAncestor: IsAncestor): string[] {
  return blockers.filter((b) => supersedingGreen(b, rows, isAncestor) === undefined);
}

/** The sha of the first green PC gate row at a descendant of the red named by an "open PC gate red" blocker; undefined when not such a blocker or not superseded. */
export function supersedingGreen(blocker: string, rows: readonly PushBlockRow[], isAncestor: IsAncestor): string | undefined {
  const red = OPEN_RED_BLOCKER_RE.exec(blocker)?.[1];
  if (!red) return undefined;
  const greens = rows.filter(isPcRow).filter((r) => r.kind.startsWith('gate') && r.verdict === 'ok' && r.sha !== '');
  const reds = rows.filter((r) => r.sha.startsWith(red));
  return greens.find((g) => reds.some((r) => g.sha !== r.sha && isAncestor(r.sha, g.sha)))?.sha;
}

/** The status file's latest sha when its red class is exempt (flaky); empty set otherwise. Never throws. */
export function exemptRedShas(statusDir: string): Set<string> {
  const s = readPcGateFile(statusDir) as (PcFileStatus & { redClass?: { verdict?: string } | null }) | undefined;
  const v = s?.redClass?.verdict;
  return new Set(typeof s?.sha === 'string' && typeof v === 'string' && PUSH_EXEMPT_RED_CLASSES.includes(v) ? [s.sha] : []);
}
