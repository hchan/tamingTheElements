import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { acquireLease } from '../../tools/ci/lease';
import { pushCleanNight, readPushStatus, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { PUSH_LEASE } from '../../tools/ci/pusher';
import { PUSH_SLOT_WT_REL, pushSlot, slotDecision, type SlotDeps } from '../../tools/ci/push-slot';

// One push attempt per slot (23:00, 02:00, 05:00). Everything is injected: no real git, gh, lock or origin is touched.
const OLD = 'a'.repeat(40);
const SHA = 'c'.repeat(40);
const NOW = new Date(2026, 11, 11, 23, 5, 0).getTime();
const AT02 = new Date(2026, 11, 12, 2, 0, 0).getTime();
const at = (h: number, m = 0, day = 11): string => new Date(2026, 11, day, h, m, 0).toISOString();

let dir = '';
let savedPlatform: string | undefined;
beforeEach(() => {
  // The run ledger only appends on the Mac (tools/ci/run-ledger.ts); pin it so the Linux PC gate writes runs.jsonl too.
  savedPlatform = process.env['TTE_PLATFORM'];
  process.env['TTE_PLATFORM'] = 'darwin';
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'push-slot-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  if (savedPlatform === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = savedPlatform;
});

const writeJson = (name: string, v: unknown): void => { writeFileSync(join(dir, name), `${JSON.stringify(v)}\n`); };
const precheck = (o: { sha?: string; pass?: boolean; finishedAt?: string } = {}): void => { writeJson('nightly-precheck.json', { schema: 1, sha: o.sha ?? SHA, pass: o.pass ?? true, finishedAt: o.finishedAt ?? at(23, 3) }); };
const pc = (o: { sha?: string; state?: string } = {}): void => { writeJson('pc-gate-status.json', { sha: o.sha ?? SHA, state: o.state ?? 'pass', updatedAt: at(23, 4) }); };
const nightly = (red = false): NightlyStatus => {
  const base = pendingStatus(OLD, 'raw-1', 's');
  return red ? finishStatus(base, 1, { passed: 1, failed: [{ file: 'x.spec.ts', title: 't' }], flaky: [] }, [], 'f', 'PC') : finishStatus(base, 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
};

interface Call { cmd: string[]; cwd: string }
interface Opts { pushCode?: number; lock?: boolean; waited?: number[]; precheckAppearsAfterWait?: boolean; shaOnOrigin?: boolean; nothingAhead?: boolean }
function mk(calls: Call[], o: Opts = {}, st: NightlyStatus | undefined = nightly()): SlotDeps {
  const t = { v: NOW };
  const push: PushDeps = {
    env: {}, repo: dir, statusDir: dir, now: () => new Date(t.v), out: () => undefined, sleepSync: (ms) => { t.v += ms; },
    run: (cmd, args, cwd) => {
      calls.push({ cmd: [cmd, ...args], cwd });
      const a = [...args];
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: code ? 'rejected' : '' });
      // sha is on origin only when asked; every other ancestry question answers yes.
      if (cmd === 'git' && a[0] === 'merge-base') return ok('', (a[2] === SHA || a[2] === OLD) && a[3] === 'origin/main' && o.shaOnOrigin !== true ? 1 : 0);
      if (cmd === 'git' && a[0] === 'rev-parse') return ok('', 1);
      if (cmd === 'git' && a[0] === 'push') return ok('', o.pushCode ?? 0);
      if (cmd === 'git' && a[0] === 'rev-list') return ok(o.nothingAhead ? '0\n' : '2\n');
      return ok();
    },
  };
  return {
    push, lockLive: () => o.lock === true, readNightly: () => st,
    waitForPrecheck: (ms) => { o.waited?.push(ms); if (o.precheckAppearsAfterWait) precheck(); return o.precheckAppearsAfterWait === true; },
  };
}
const pushes = (c: Call[]): number => c.filter((x) => x.cmd[0] === 'git' && x.cmd[1] === 'push').length;
const gh = (c: Call[]): number => c.filter((x) => x.cmd[0] === 'gh').length;
const forced = (c: Call[]): boolean => c.some((x) => x.cmd.some((a) => /^(--force|-f|--force-with-lease.*)$/.test(a)));
const rows = (): { slot?: string; pushed?: boolean; blockers?: string[] }[] => readFileSync(join(dir, 'runs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as never);

describe('slotDecision (pure)', () => {
  const base = { slot: '23' as const, lockLive: false, precheckDone: true, waitedMs: 0 };
  it('skips whenever the nightly-fix lock is live', () => {
    for (const slot of ['23', '02', '05'] as const) expect(slotDecision({ ...base, slot, lockLive: true })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('holds the night') as string) });
  });
  it('slot 23 waits for tonights precheck, at most 100 minutes', () => {
    expect(slotDecision({ ...base, precheckDone: false })).toMatchObject({ action: 'wait', maxMs: 100 * 60_000 });
    expect(slotDecision({ ...base, precheckDone: false, waitedMs: 40 * 60_000 })).toMatchObject({ action: 'wait', maxMs: 60 * 60_000 });
    expect(slotDecision({ ...base, precheckDone: false, waitedMs: 100 * 60_000 })).toEqual({ action: 'attempt' });
  });
  it('slots 02 and 05 never wait', () => {
    expect(slotDecision({ ...base, slot: '02', precheckDone: false })).toEqual({ action: 'attempt' });
    expect(slotDecision({ ...base, slot: '05', precheckDone: false })).toEqual({ action: 'attempt' });
  });
});

describe('pushSlot 23', () => {
  it('pushes the precheck-green tip once, dispatches Pages, records a slot-tagged row', () => {
    precheck(); pc();
    const calls: Call[] = [];
    pushSlot(mk(calls), '23', NOW);
    expect(pushes(calls)).toBe(1);
    expect(calls.find((c) => c.cmd[1] === 'push')?.cmd.join(' ')).toContain(`${SHA}:`);
    expect(forced(calls)).toBe(false);
    expect(gh(calls)).toBe(1);
    expect(readPushStatus(dir)).toMatchObject({ pushed: true, slot: '23' });
    expect(rows().at(-1)).toMatchObject({ slot: '23', pushed: true });
  });
  it('no push when the PC gate is not green at that sha', () => {
    precheck(); pc({ sha: OLD });
    const calls: Call[] = [];
    pushSlot(mk(calls), '23', NOW);
    expect(pushes(calls)).toBe(0); expect(gh(calls)).toBe(0);
    expect(readPushStatus(dir)).toMatchObject({ pushed: false, slot: '23' });
  });
  it('no push when the PC gate is red', () => {
    precheck(); pc({ state: 'red' });
    const calls: Call[] = [];
    pushSlot(mk(calls), '23', NOW);
    expect(pushes(calls)).toBe(0);
  });
  it('no push when the precheck failed', () => {
    precheck({ pass: false }); pc();
    const calls: Call[] = [];
    pushSlot(mk(calls), '23', NOW);
    expect(pushes(calls)).toBe(0);
  });
  it('no push when the newest nightly has a new unrecorded red', () => {
    precheck(); pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, {}, nightly(true)), '23', NOW);
    expect(pushes(calls)).toBe(0);
    expect(readPushStatus(dir)?.blockers.join(' ')).toContain('red');
  });
  it('a precheck from before tonight is not tonights: waits, then refuses', () => {
    precheck({ finishedAt: at(23, 3, 10) }); pc();
    const waited: number[] = [];
    const calls: Call[] = [];
    pushSlot(mk(calls, { waited }), '23', NOW);
    expect(waited).toEqual([100 * 60_000, 40 * 60_000]); // wait-until.sh ends one call at 1 h
    expect(pushes(calls)).toBe(0);
    expect(readPushStatus(dir)?.pushed).toBe(false);
  });
  it('a precheck that finishes during the wait is pushed', () => {
    pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, { precheckAppearsAfterWait: true }), '23', NOW);
    expect(pushes(calls)).toBe(1);
  });
  it('live nightly-fix lock: skip, nothing run, row says it holds the night', () => {
    precheck(); pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, { lock: true }), '23', NOW);
    expect(calls).toEqual([]);
    expect(readPushStatus(dir)).toMatchObject({ pushed: false, slot: '23' });
    expect(rows().at(-1)?.blockers?.join(' ')).toContain('holds the night');
  });
  it('already on origin: no push, no Pages dispatch', () => {
    precheck(); pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, { shaOnOrigin: true }), '23', NOW);
    expect(pushes(calls)).toBe(0);
    expect(gh(calls)).toBe(0);
    expect(readPushStatus(dir)?.slot).toBe('23');
  });
  it('lease held: recorded, never pushed, never forced', () => {
    precheck(); pc();
    expect(acquireLease(join(dir, 'tte-locks'), PUSH_LEASE, { ttlHard: 1e15, heartbeatMs: 1e15, now: () => NOW })).not.toBeNull();
    const calls: Call[] = [];
    pushSlot(mk(calls), '23', NOW);
    expect(pushes(calls)).toBe(0); expect(gh(calls)).toBe(0);
    expect(readPushStatus(dir)?.blockers.join(' ')).toContain('lease-held');
    expect(forced(calls)).toBe(false);
  });
  it('a rejected push: no dispatch, not forced', () => {
    precheck(); pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, { pushCode: 1 }), '23', NOW);
    expect(gh(calls)).toBe(0);
    expect(forced(calls)).toBe(false);
    expect(readPushStatus(dir)?.blockers.join(' ')).toContain('not forced');
  });
});

describe('nothing ahead of origin', () => {
  it('finishes at once in every slot: no wait, no push, no Pages, no blocker', () => {
    for (const slot of ['23', '02', '05'] as const) {
      const calls: Call[] = [];
      const waited: number[] = [];
      pushSlot(mk(calls, { nothingAhead: true, waited }), slot, NOW);
      expect(waited).toEqual([]);
      expect(pushes(calls)).toBe(0); expect(gh(calls)).toBe(0);
      expect(readPushStatus(dir)).toMatchObject({ pushed: true, blockers: [], slot });
    }
  });
});

describe('pushSlot 02 and 05', () => {
  it('skip on a live lock without running anything', () => {
    const calls: Call[] = [];
    pushSlot(mk(calls, { lock: true }), '05', AT02);
    expect(calls).toEqual([]);
    expect(readPushStatus(dir)).toMatchObject({ slot: '05', pushed: false });
  });
  it('use the existing picker in their own worktree and tag the row', () => {
    const calls: Call[] = [];
    pushSlot(mk(calls), '02', AT02);
    expect(calls.some((c) => c.cwd.endsWith(PUSH_SLOT_WT_REL))).toBe(true);
    expect(calls.some((c) => c.cwd.endsWith(join('.scratch', 'nightly-wt')))).toBe(false);
    expect(readPushStatus(dir)?.slot).toBe('02');
  });
});

describe('pushCleanNight worktree parameter', () => {
  it('defaults to .scratch/nightly-wt and takes another worktree and a slot', () => {
    const calls: Call[] = [];
    const d: PushDeps = mk(calls).push;
    pushCleanNight(d, nightly(), AT02);
    expect(calls.some((c) => c.cwd.endsWith(join('.scratch', 'nightly-wt')))).toBe(true);
    calls.length = 0;
    pushCleanNight(d, nightly(), AT02, false, '', { wtRel: PUSH_SLOT_WT_REL, slot: '05' });
    expect(calls.some((c) => c.cwd.endsWith(PUSH_SLOT_WT_REL))).toBe(true);
    expect(readPushStatus(dir)?.slot).toBe('05');
  });
});
