/** pc-gate `status` text: one-line describe, detail lines, passes-on-main, and the status command (split out of pc-gate.ts, no behaviour change). */
import { withTimeout, STATUS_PROBE_TIMEOUT_MS } from './pc-gate-fallbacks';
import { freshSubmitHint } from './pc-gate-stale';
import { failureLabel, failureLines, needsReportLine, pendingLine, probeLine, tickStale, unreachableLine } from './pc-gate-logic';
import { readStored, type StoredStatus, readLastTick } from './pc-gate-store';
import { join } from 'node:path';
import { worktreeCheckLines } from './pc-gate-worktree-checks';
import { logFb } from './pc-gate-collect';
import { readRows, markOrphaned } from './builder-gate-ledger';
import { jobIdSubmittedAt, orphanReason } from './pc-gate-orphan';
import { openUnverified, unverifiedLine } from './repo-unverified';
import type { Deps } from './pc-gate';

/** RED line for a corrupt status file, so it is never mistaken for "never run"; null when readable or missing. */
export const unreadableLine = (s: StoredStatus): string | null =>
  s.unreadable ? `pc-gate: RED status file UNREADABLE (corrupt, not a fresh start): ${s.unreadable}; fix or delete it` : null;

/** One-line status; marks STALE when the status sha is not main HEAD (mainSha), so old reds are told from new ones. */
export const describe = (s: StoredStatus, mainSha?: string): string =>
  `pc-gate: ${s.unreadable ? 'UNREADABLE' : (s.state ?? 'never run')} sha ${(s.sha ?? '-').slice(0, 7)} lastGreen ${(s.lastGreenSha ?? '-').slice(0, 7)}` +
  `${s.failed.length > 0 ? ` failed ${s.failed.slice(0, 5).join(', ')}` : ''}${s.freeze.on ? ` FREEZE (${s.freeze.reason})` : ''}` +
  `${needsReportLine(s) ? ` NOT-RUN x${String(s.notRunStreak)}` : ''}` +
  `${mainSha && s.sha && s.sha !== mainSha ? ` STALE (main is ${mainSha.slice(0, 7)})` : ''}`;

/** Queue place text at print time: live `ahead` (jobs waiting in front) gives 'queued N' (N = ahead + 1) or 'running'; no live reading keeps the stored value marked '(stale)' (the stored place is stale, not the job). */
export function queuePlaceText(stored: StoredStatus['queuePlace'] | undefined, ahead: number | undefined): string {
  if (ahead === undefined) return stored ? `${stored} (stale)` : 'unknown';
  return ahead > 0 ? `queued ${String(ahead + 1)}` : 'running';
}

/** Queue place for a final status (red or pass): the job is done, never 'running'; the time is the status update in local time. */
export function finalPlaceText(st: StoredStatus): string | null {
  if (st.state !== 'red' && st.state !== 'pass') return null;
  const at = new Date(st.updatedAt);
  const when = Number.isNaN(at.getTime()) ? 'time unknown' : `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  return `done (${st.state}, collected ${when})`;
}

/** Detail block for `status`: the last non-green failure (red, not-run or a retry pending), never after a pass; stage, exit code, cause, parsed lines, then the gpu:log command. */
export function detailLines(s: StoredStatus): string[] {
  if (s.state === 'pass') return [];
  const label = failureLabel(s.failure);
  const pend = pendingLine(s, s.rawId);
  return [...(pend ? [pend] : []), ...(label ? [label] : []), ...failureLines(s.failure)];
}

/** Sha of a later green record (lastGreen) that contains the failed sha and sits on main; null otherwise. */
export function passesOnMain(s: StoredStatus, head: string | undefined, isAncestor: ((a: string, b: string) => boolean) | undefined): string | null {
  if (!head || !isAncestor || !s.sha || (s.state !== 'red' && s.state !== 'not-run')) return null;
  const sha = s.sha;
  const cands = [s.lastGreenSha];
  for (const c of cands) {
    if (!c || c === sha) continue;
    try { if (isAncestor(sha, c) && isAncestor(c, head)) return c; } catch { /* unknown ancestry: no claim */ }
  }
  return null;
}

/** pc:probe's verdict (same cache and flag); a throwing check counts as unknown, not down. */
export async function downLine(d: Deps): Promise<string | undefined> {
  try { return await d.pcDown?.(); } catch { return undefined; }
}

export async function status(d: Deps): Promise<number> {
  const st = readStored(d.dir);
  const ticked = { ...st, lastTickAt: readLastTick(d.dir) };
  let head: string | undefined;
  try {
    head = d.mainSha();
  } catch {
    head = undefined;
  }
  const stale0 = freshSubmitHint(st, head, d.now()) !== null || tickStale(d.now(), ticked, d.localOffsetMin?.() ?? 0) !== null;
  const down = await downLine(d);
  if (down) d.out(`pc-gate: PC down (same verdict as pc:probe): ${down}\n`);
  if (!down && (st.state === 'pending' || st.state === 'unreachable' || stale0)) {
    let probe: boolean | undefined;
    let why: string | null = null;
    try {
      probe = await withTimeout(d.queue.ready(), d.probeTimeoutMs ?? STATUS_PROBE_TIMEOUT_MS);
      if (probe === undefined) why = 'timed out';
    } catch { probe = false; why = 'failed'; }
    d.out(`${probeLine(st, stale0, probe) ?? ''}\n`);
    if (why !== null) {
      // status-fallback: the pending job could not be read; show the last cached state with its age instead.
      const at = Date.parse(st.updatedAt);
      const age = Number.isNaN(at) ? 'unknown age' : `${String(Math.round((d.now().getTime() - at) / 60_000))} min old`;
      d.out(`pc-gate: status fallback: PC probe ${why}; last cached state (${age}): ${describe(st, head)}\n`);
      logFb(d, { id: 'status-fallback', trigger: `probe ${why}`, outcome: `printed cached state (${age})` });
    }
  }
  const unr = unreachableLine(st, d.localOffsetMin?.() ?? 0);
  if (unr) d.out(`${unr}\n`);
  const bad = unreadableLine(st);
  if (bad) d.out(`${bad}\n`);
  d.out(`${describe(st, head)}\n`);
  const owed = unverifiedLine(openUnverified(d.dir, st.lastGreenSha, d.isAncestor), d.dir, head, d.isAncestor);
  if (owed) d.out(`${owed}\n`);
  if (st.sentPriority) {
    let ahead: number | undefined;
    if (!down && st.state === 'pending' && st.rawId && d.queue.ahead) {
      try { ahead = await withTimeout(d.queue.ahead(st.rawId), d.probeTimeoutMs ?? STATUS_PROBE_TIMEOUT_MS); } catch { ahead = undefined; }
    }
    d.out(`pc-gate: last submit priority ${st.sentPriority}, queue place ${down ? 'pc down' : (finalPlaceText(st) ?? queuePlaceText(st.queuePlace, ahead))}\n`);
  }
  for (const l of detailLines(st)) d.out(`${l}\n`);
  const ok = passesOnMain(st, head, d.isAncestor);
  if (ok) d.out(`pc-gate: already passes on main ${ok.slice(0, 7)} (a later green run contains the failed sha ${(st.sha ?? '').slice(0, 7)}); the red above is not live\n`);
  // PC down: "start fresh" and "no tick" hints would send the reader to a submit that cannot run; the down line above is the answer.
  const fresh = down ? null : freshSubmitHint(st, head, d.now());
  if (fresh) d.out(`${fresh}\n`);
  const stale = down ? null : tickStale(d.now(), ticked, d.localOffsetMin?.() ?? 0);
  if (stale) d.out(`${stale}\n`);
  // Builder worktrees' PC checks (cb.log): tells 'still running' from 'failed'.
  for (const l of worktreeCheckLines(d.worktreesDir ?? join(d.dir, '..', '..', '.claude', 'worktrees'), join(d.dir, 'wt-checks-seen.txt'))) d.out(`${l}\n`);
  return 0;
}

/** Tick lines for uncollected PC check jobs submitted from builder worktrees (not main): worktree, job id, state, age. */
export async function builderJobLines(d: Deps): Promise<string[]> {
  let rows: ReturnType<typeof readRows>;
  try { rows = readRows(d.dir).filter((r) => r.collected !== true && r.orphaned !== true && r.branch !== 'main'); } catch { return []; }
  const out: string[] = [];
  const alive = d.pidAlive ?? defaultPidAlive;
  for (const r of rows) {
    // No recorded submit time: use the timestamp in the job id so the age rule can still fire.
    const submittedAt = r.submittedAt ?? jobIdSubmittedAt(r.jobId);
    const ageMin = submittedAt === undefined ? 0 : Math.round((d.now().getTime() - submittedAt) / 60_000);
    // A recorded dead waiter is decided before the PC probe; a pid-less row needs the probed state too.
    let state = 'unknown';
    if (r.waiterPid === undefined || alive(r.waiterPid)) {
      try {
        state = (await withTimeout(d.queue.rawState?.(r.jobId) ?? Promise.resolve(undefined), d.probeTimeoutMs ?? STATUS_PROBE_TIMEOUT_MS)) ?? 'unknown';
      } catch { /* PC unreachable: state stays unknown */ }
    }
    const why = orphanReason(r, state, ageMin, alive);
    if (why !== null) {
      out.push(`pc-gate: builder job ${r.branch} ${r.jobId} orphaned (${why === 'waiter' ? `local waiter pid ${String(r.waiterPid)} gone` : `no waiter pid, still unknown after ${String(ageMin)} min`}; not listed again)`);
      try { markOrphaned(d.dir, r.jobId); } catch { /* ledger busy: printed again next tick */ }
      continue;
    }
    const age = submittedAt === undefined ? 'unknown age' : `${String(ageMin)} min old`;
    out.push(`pc-gate: builder job ${r.branch} ${r.jobId} ${state} (${age})`);
  }
  return out;
}

function defaultPidAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}
