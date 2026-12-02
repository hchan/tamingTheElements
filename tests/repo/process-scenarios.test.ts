/**
 * Process failure scenario matrix (idea process-failure-scenario-matrix): drives the real pure/decision modules of the
 * optimistic-CI process with fakes, no network, no git. One describe per scenario; each asserts the notify line, exit code
 * or next action. Scenarios the modules hide are `it.todo` and listed in ideas/brainstorm/process-scenario-gaps.md.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CtlError } from '../../tools/gpu-queue/client';
import { readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { EMPTY_STATUS, RED_FREEZE_REASON, SUPERSEDE_PENDING_MS, decide, expireStale, finish, submitted, type PcGateStatus } from '../../tools/ci/pc-gate-logic';
import { notice } from '../../tools/ci/pc-gate-notify';
import { conflictPlan, freezeRefusal, isFrozen, isIdeasOnly, mergeIdeaSides, pcRunAfterMerge, postMergeMode } from '../../tools/ci/merge-queue-pure';
import { EXIT_CONFLICT, EXIT_MARKERS, EXIT_PC_FROZEN, rcEntry } from '../../tools/ci/mq-rc';
import { keepsRow, mergeQueueArgs, nextRow, parseQueueLine, queueLine, resolveBrief, upgradeToFix } from '../../tools/ci/mq-runner-pure';
import { rcMeaning, rcReport } from '../../tools/ci/mq-wait-pure';
import { notGateCommitLine } from '../../tools/ci/cpu-fallback';
import { EXIT_MARKED, EXIT_NEEDS_FIX, diagnose, exitFor } from '../../tools/ci/nightly-diagnose';
import { main as cpuSlotMain } from '../../tools/ci/cpu-slot';
import * as cancelMod from '../../tools/ci/cpu-slot-cancel';
import { acquireLock, makeOwner } from '../../tools/ci/gate-locks';
import { GATE_CPU_FALLBACK_NOT_FULL } from '../../tools/ci/mq-rc';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const NOON = new Date(2026, 10, 27, 12, 0);
const MID = new Date(2026, 10, 27, 12, 40); // mid-hour: a pending job from this clock hour is collected (an earlier hour is a slot rollover, see pc-gate-never-miss-two-hours.test.ts)
const MAIN = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const min = (n: number): number => n * 60_000;

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'proc-scn-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

interface Calls { cancel: string[]; submit: string[]; polls: number }
function fakeDeps(opts: { now?: Date; pollErr?: boolean; queued?: boolean }, lines: string[], calls: Calls): Deps {
  const down = (): Promise<never> => Promise.reject(new CtlError('PC unreachable (ssh failed)', 94));
  const q: GateQueue = {
    ready: () => Promise.resolve(opts.pollErr !== true),
    submit: (id) => { calls.submit.push(id); return opts.pollErr === true ? down() : Promise.resolve('raw-new'); },
    poll: () => { calls.polls++; return opts.pollErr === true ? down() : Promise.resolve(undefined); },
    fetch: () => Promise.resolve(),
    cancel: (id) => { calls.cancel.push(id); return Promise.resolve(); },
    queued: () => Promise.resolve(opts.queued === true),
  };
  return { env: {}, repo: dir, dir, now: () => opts.now ?? NOON, mainSha: () => MAIN, prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s) };
}
const calls0 = (): Calls => ({ cancel: [], submit: [], polls: 0 });

describe('(a) PC down while a job is pending', () => {
  it('tick returns 0, names the reason, and neither cancels nor submits', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: MAIN, state: 'pending', pendingSince: NOON.getTime() - min(5), rawId: 'raw-1', jobId: 'job-1' }));
    const lines: string[] = [];
    const calls = calls0();
    expect(await tick(fakeDeps({ pollErr: true }, lines, calls))).toBe(0);
    expect(calls.cancel).toEqual([]);
    expect(calls.submit).toEqual([]);
    expect(readStored(dir).state).toBe('pending');
    expect(lines.join('')).toMatch(/pc-gate:/);
  });
  it('decide says collect (never submit) for a fresh pending job on main', () => {
    const d = decide({ now: MID, mainSha: MAIN, status: { ...EMPTY_STATUS, sha: MAIN, state: 'pending', pendingSince: MID.getTime() - min(5) }, nightly: 'idle', optIn: true });
    expect(d.action).toBe('collect');
  });
});

describe('(b) pending job on a non-main sha older than 30 min, PC up', () => {
  const pend = (age: number): PcGateStatus => ({ ...EMPTY_STATUS, sha: OLD, state: 'pending', pendingSince: NOON.getTime() - age });
  it('decide supersedes after 30 min and collects before', () => {
    const at = (age: number) => decide({ now: MID, mainSha: MAIN, status: { ...pend(age), pendingSince: MID.getTime() - age }, nightly: 'idle', optIn: true });
    expect(at(SUPERSEDE_PENDING_MS - 1).action).toBe('collect');
    expect(at(SUPERSEDE_PENDING_MS + 1)).toMatchObject({ action: 'cancel-stale', superseded: true });
  });
  it('tick cancels a still-queued superseded job and records not-run, then submits on main', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...pend(min(40)), rawId: 'raw-old', jobId: 'job-old' }));
    const lines: string[] = [];
    const calls = calls0();
    expect(await tick(fakeDeps({ queued: true }, lines, calls))).toBe(0);
    expect(calls.cancel).toEqual(['raw-old']);
    expect(lines.join('')).toContain('cancelled, recorded not-run');
    expect(calls.submit.length).toBe(1);
  });
  it('a superseded job already executing is left to finish (no cancel)', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...pend(min(40)), rawId: 'raw-old', jobId: 'job-old' }));
    const lines: string[] = [];
    const calls = calls0();
    await tick(fakeDeps({ queued: false }, lines, calls));
    expect(calls.cancel).toEqual([]);
    expect(lines.join('')).toContain('already executing: left to finish');
  });
});

describe('(c) first red freezes', () => {
  const red1 = finish(EMPTY_STATUS, { now: new Date(NOON.getTime() - min(100)), sha: OLD, rc: 1, failed: ['tests/x.test.ts'] });
  it('a fresh single-file red freezes at once', () => {
    expect(red1.freeze).toEqual({ on: true, reason: RED_FREEZE_REASON });
  });
  it('a pass lifts the freeze', () => {
    expect(finish(red1, { now: NOON, sha: MAIN, rc: 0 }).freeze.on).toBe(false);
  });
  it('the notify line for the red names the stage and failing file, never a bare red', () => {
    const n = notice({ now: NOON, status: { ...red1, rawId: null, jobId: null }, lastKey: null, logPath: '/log' } as Parameters<typeof notice>[0]);
    expect(n?.line).toContain('pc-gate RED');
    expect(n?.line).toContain('tests/x.test.ts');
  });
  it('a newer-sha submit keeps the freeze until a verdict arrives', () => {
    expect(submitted(red1, MAIN, NOON).freeze.on).toBe(true);
  });
  it('under a freeze: no PC auto-submit after a merge, and the merge mode names the freeze (a --fix merge is annotated, not blocked)', () => {
    expect(pcRunAfterMerge({ subject: 'Merge red-fix x', branch: 'red-fix-x', frozen: true })).toEqual({ submit: false, reason: 'PC gate freeze' });
    const m = postMergeMode({ flagOn: true, frozen: true, fix: true, changed: ['tools/ci/a.ts'] });
    expect(m.mode).toBe('optimistic');
    expect(m.reason).toContain('--fix merge');
    expect(m.reason).toContain('PC gate freeze on');
  });
  it('isFrozen reads the status file freeze flag', () => {
    expect(isFrozen('/g', () => JSON.stringify({ freeze: { on: true } }))).toBe(true);
    const err = (code: string) => () => { throw Object.assign(new Error(code), { code }); };
    const warn = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(isFrozen('/g', err('ENOENT'))).toBe(false);
      // Fail closed (commit 2c4b58d28): an unreadable status file counts as frozen.
      expect(isFrozen('/g', err('EACCES'))).toBe(true);
      expect(isFrozen('/g', err('EISDIR'))).toBe(true);
    } finally { warn.mockRestore(); }
  });
  it('only --fix merges land under a freeze: a non-fix merge is refused with its own rc', () => {
    expect(freezeRefusal({ frozen: true, fix: false })).toContain('only --fix merges land');
    expect(freezeRefusal({ frozen: true, fix: true })).toBeUndefined();
    expect(freezeRefusal({ frozen: false, fix: false })).toBeUndefined();
    expect(EXIT_PC_FROZEN).toBe(13);
    expect(rcMeaning(EXIT_PC_FROZEN)).toContain('frozen');
    expect(rcEntry(13)?.name).toBe('EXIT_PC_FROZEN');
  });
});

describe('(c) runner under a freeze', () => {
  it('rc 13 keeps the row (like rc 6); other rcs drop it', () => {
    expect(keepsRow(EXIT_PC_FROZEN)).toBe(true);
    expect(keepsRow(6)).toBe(true);
    expect(keepsRow(17)).toBe(true); // dirty main is global: keep the row, retry
    expect([0, 4, 5, 7, 8, 10].some(keepsRow)).toBe(false);
  });
  it('a --fix row is passed --fix; two-field rows (mq-add.sh) still parse as non-fix', () => {
    expect(parseQueueLine('b\tMerge x (wp)')).toEqual({ branch: 'b', subject: 'Merge x (wp)', fix: false });
    const fix = parseQueueLine(queueLine('b', 'Merge a\tb', true).trimEnd());
    expect(fix).toEqual({ branch: 'b', subject: 'Merge a\tb', fix: true });
    expect(mergeQueueArgs(fix)).toEqual(['pnpm', 'merge:queue', '--fix', 'b', 'Merge a\tb']);
    expect(mergeQueueArgs(parseQueueLine('b\ts'))).toEqual(['pnpm', 'merge:queue', 'b', 's']);
    expect(queueLine('b', 's', false)).toBe('b\ts\n');
  });
  it('nextRow: head when unfrozen; first fix row when frozen, none when no fix row queued', () => {
    const rows = ['a\tsa', 'b\tsb\t--fix', 'c\tsc\t--fix'];
    expect(nextRow(rows, false)).toBe('a\tsa');
    expect(nextRow(rows, true)).toBe('b\tsb\t--fix');
    expect(nextRow(['a\tsa'], true)).toBeUndefined();
    expect(nextRow([], false)).toBeUndefined();
  });
  it('upgradeToFix rewrites a queued non-fix row in place; no-op for a fix or missing row', () => {
    const rows = ['a\tsa', 'b\tsb'];
    expect(upgradeToFix(rows, 'b', 'sb2')).toEqual(['a\tsa', 'b\tsb2\t--fix']);
    expect(upgradeToFix(['b\tsb\t--fix'], 'b', 'sb')).toBeUndefined();
    expect(upgradeToFix(rows, 'z', 's')).toBeUndefined();
  });
  it('rc 13 has a resolve-brief reason in the table', () => {
    expect(rcEntry(13)?.why).toContain('frozen');
  });
});

describe('(d) night NOT PUSHED then nightly:diagnose', () => {
  it('a stale pending job expires to not-run and bumps the streak', () => {
    const s = expireStale({ ...EMPTY_STATUS, sha: OLD, state: 'pending', pendingSince: NOON.getTime() - min(90) }, NOON);
    expect(s.state).toBe('not-run');
    expect(s.notRunStreak).toBe(1);
  });
  const AT_0600 = new Date(2026, 10, 27, 6, 0);
  const notPushed = { finishedAt: new Date(2026, 10, 27, 2, 30).toISOString(), pushed: false, blockers: ['gate red'] };
  const input = { now: AT_0600, push: notPushed, mainAhead: true, logPath: 'x.log' };
  it('nightly:diagnose maps NOT PUSHED to exit 20, then 21 once the marker or --mark is set, 0 when pushed', () => {
    const d = diagnose(input);
    expect(d.needsFix).toBe(true);
    expect(d.brief).toContain('NOT PUSHED');
    expect(exitFor(d, [])).toBe(EXIT_NEEDS_FIX);
    expect(EXIT_NEEDS_FIX).toBe(20);
    expect(exitFor(d, ['--mark'])).toBe(EXIT_MARKED);
    const marked = diagnose({ ...input, marker: d.night });
    expect(marked.alreadyMarked).toBe(true);
    expect(exitFor(marked, [])).toBe(21);
    const ok = diagnose({ ...input, push: { ...notPushed, pushed: true } });
    expect(exitFor(ok, [])).toBe(0);
  });
});

describe('(e) merge-queue conflicts', () => {
  it('rc 4 is a conflict and writes a resolve brief naming the branch', () => {
    expect(rcMeaning(EXIT_CONFLICT)).toBe('conflict');
    expect(rcEntry(4)?.name).toBe('EXIT_CONFLICT');
    const brief = resolveBrief('wp-x', 'Do x', EXIT_CONFLICT, '');
    expect(brief).toContain('- resolve-wp-x |');
    expect(brief).toContain('rc 4 merge aborted on conflicts');
    expect(rcReport('wp-x', { rc: 4, line: 'mq: wp-x rc=4' })).toBe('mq: wp-x rc=4 (conflict)');
  });
  it('a second brief for the same branch is not appended', () => {
    const first = resolveBrief('wp-x', 'Do x', EXIT_CONFLICT, '');
    expect(resolveBrief('wp-x', 'Do x', EXIT_CONFLICT, first)).toBe('');
  });
  it('rc 5 (markers) also briefs; rc 3 (skip) does not', () => {
    expect(resolveBrief('wp-y', 's', EXIT_MARKERS, '')).toContain('conflict markers');
    expect(resolveBrief('wp-y', 's', 3, '')).toBe('');
  });
  it('a ledger-only (ideas/) conflict is auto-unioned, not rc 4: status follows the folder', () => {
    expect(isIdeasOnly(['ideas/done/a.md', 'ideas/brainstorm/b.md'])).toBe(true);
    expect(isIdeasOnly(['ideas/done/a.md', 'src/x.ts'])).toBe(false);
    const ours = '---\nstatus: done\nadded: 2026-11-30\n---\n\n# A\n\nours line\n';
    const theirs = '---\nstatus: idea\nadded: 2026-11-30\n---\n\n# A\n\ntheirs line\n';
    const out = mergeIdeaSides('ideas/done/a.md', ours, theirs);
    expect(out).toContain('status: done');
    expect(out).toContain('ours line');
    expect(out).toContain('theirs line');
  });
  it('conflictPlan decides the merge-queue conflict outcome and rc without git', () => {
    const additive = ['docs/REPO-MAP.md', 'src/core/index.ts'];
    const ok = () => true;
    expect(conflictPlan({ files: ['ideas/done/a.md'], additive, resolvable: ok })).toEqual({ action: 'ideas-union' });
    expect(conflictPlan({ files: ['tools/ci/owed-reruns.json'], additive, resolvable: ok })).toEqual({ action: 'ledger' });
    expect(conflictPlan({ files: ['tools/ci/owed-reruns.json', 'src/a.ts'], additive, resolvable: ok })).toEqual({ action: 'abort', rc: EXIT_CONFLICT });
    expect(conflictPlan({ files: ['docs/REPO-MAP.md'], additive, resolvable: ok })).toEqual({ action: 'additive', files: ['docs/REPO-MAP.md'] });
    expect(conflictPlan({ files: ['docs/REPO-MAP.md'], additive, resolvable: () => false })).toEqual({ action: 'abort', rc: EXIT_CONFLICT });
    expect(conflictPlan({ files: ['docs/REPO-MAP.md', 'src/a.ts'], additive, resolvable: ok })).toEqual({ action: 'abort', rc: EXIT_CONFLICT });
    expect(conflictPlan({ files: [], additive, resolvable: ok })).toEqual({ action: 'abort', rc: EXIT_CONFLICT });
    expect(conflictPlan({ files: ['ideas/a.md', 'src/a.ts'], additive, resolvable: ok })).toEqual({ action: 'abort', rc: EXIT_CONFLICT });
  });
});

describe('(f) fallback gate label vs TTE_REQUIRE_FULL_GATE', () => {
  it('the cpu-fallback result line says it is NOT a full gate:commit', () => {
    expect(notGateCommitLine(3)).toBe('NOT a full gate:commit: cpu-fallback ran only 3 targeted test files');
    expect(notGateCommitLine(3)).not.toMatch(/^gate:commit/);
  });
  it('TTE_REQUIRE_FULL_GATE=1 turns a passing fallback into exit 77; unset it stays 0', async () => {
    vi.spyOn(cancelMod, 'makeCancelProbe').mockReturnValue(() => undefined);
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      acquireLock({ root: dir }, 'cpu-slot-1', makeOwner('x'));
      const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: dir, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_FALLBACK_CMD: process.execPath + ' -e 0' };
      const cmd = ['--', process.execPath, '-e', 'process.exit(9)'];
      expect(await cpuSlotMain(cmd, { ...env, TTE_REQUIRE_FULL_GATE: '1' })).toBe(GATE_CPU_FALLBACK_NOT_FULL);
      expect(await cpuSlotMain(cmd, env)).toBe(0);
    } finally { out.mockRestore(); err.mockRestore(); vi.restoreAllMocks(); }
  });
});
