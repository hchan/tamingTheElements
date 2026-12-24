import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isLongJob, acquireSlot, isPassthrough, oldestHolderLine, EXIT_CPU_SLOT_TIMEOUT, decideWait, loadCapOf, loadWaitDefault, main, queuePosition, shouldWaitForLoad, slotCount, waitMessage, formatHolders, STILL_QUEUED_LINE, WAIT_LOG_MS, PRIORITY_MAX_DEFER_MS, type SlotWait } from '../../tools/ci/cpu-slot';
import * as cancelMod from '../../tools/ci/cpu-slot-cancel';
import { cancelReason } from '../../tools/ci/cpu-slot-cancel';
import { CANCELLED, EXIT_CPU_SLOT_CANCELLED } from '../../tools/ci/cpu-slot';
import { CPU_BUILDER_LOAD_WAIT_MS, CPU_LOAD_WAIT_MS, loadWaitMs } from '../../tools/ci/cpu-slot';
import { readFileSync } from 'node:fs';
import { GATE_CODES, GATE_CPU_FALLBACK_NOT_FULL, RC_TABLE, MQ_ADD_CODES } from '../../tools/ci/mq-rc';
import { acquireLock, lockHolder, makeOwner, releaseLock } from '../../tools/ci/gate-locks';
import { scratchRoot } from './helpers/scratch-root';
import { classifyGate } from '../../tools/ci/resubmit-gate-decide';

// load1 is the machine's own unless a test sets it.
const fakeLoad = vi.hoisted(() => ({ load1: undefined as number | undefined }));
vi.mock('node:os', async (original) => {
  const os = await original<typeof import('node:os')>();
  return { ...os, loadavg: () => (fakeLoad.load1 === undefined ? os.loadavg() : [fakeLoad.load1, 0, 0]) };
});

// main() sleeps for real unless a test sets fakeClock.now, which each sleep then advances.
const fakeClock = vi.hoisted(() => ({ now: undefined as number | undefined }));
vi.mock('../../tools/sleep', async (original) => {
  const s = await original<typeof import('../../tools/sleep')>();
  return { ...s, sleep: (ms: number) => { if (fakeClock.now === undefined) return s.sleep(ms); fakeClock.now += ms; return Promise.resolve(); } };
});

let root: string;
let t = Date.now();
// Hermetic: the real probe reads this checkout's branch (merged or stale branches would cancel the main() tests).
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'cpu-slot-')); vi.spyOn(cancelMod, 'makeCancelProbe').mockReturnValue(() => undefined); });
afterEach(() => { fakeLoad.load1 = undefined; fakeClock.now = undefined; vi.restoreAllMocks(); rmSync(root, { recursive: true, force: true }); });

const wait = (over: Partial<SlotWait> = {}): SlotWait => {
  t = Date.now();
  return { root, slots: 1, pollMs: 10, timeoutMs: 1000, load: () => 0, cap: 10, now: () => t, sleep: (ms) => { t += ms; return Promise.resolve(); }, ...over };
};
const node = (code: string): string[] => ['--', process.execPath, '-e', code];

describe('cpu-slot', () => {
  it('long jobs leave one of 3 slots free so a gate job still gets a slot', async () => {
    const long = (): SlotWait => wait({ slots: 3, long: true, timeoutMs: 50 });
    expect(await acquireSlot(long(), 'balance:compare')).toBe('cpu-slot-1');
    expect(await acquireSlot(long(), 'balance:compare')).toBe('cpu-slot-2');
    expect(await acquireSlot(long(), 'balance:compare')).toBeUndefined(); // third long job waits
    expect(await acquireSlot(wait({ slots: 3 }), 'gate:fast')).toBe('cpu-slot-3');
    expect(isLongJob(['pnpm', 'balance:record'], {})).toBe(true);
    expect(isLongJob(['pnpm', 'gate:fast'], {})).toBe(false);
  });

  it('a slot held by a dead pid is reclaimed and the reclaim is logged', async () => {
    acquireLock({ root }, 'cpu-slot-1', { ...makeOwner('dead', Date.now()), pid: 999999 });
    const lines: string[] = [];
    expect(await acquireSlot(wait({ reclaimLog: (l) => lines.push(l) }), 'n')).toBe('cpu-slot-1');
    expect(lines.join('\n')).toMatch(/cpu-slot-1: reclaimed from pid 999999: holder pid 999999 is dead/);
    releaseLock({ root }, 'cpu-slot-1');
  });

  it('a slot held past the 4 h hard deadline is reclaimed even though its pid is alive, and the reclaim is logged', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('old', Date.now()));
    const lines: string[] = [];
    const w = wait({ reclaimLog: (l) => lines.push(l) });
    t += 4 * 3600_000 + 1000; // the slot clock is the wait's own `now`
    expect(await acquireSlot(w, 'n')).toBe('cpu-slot-1');
    expect(lines.join('\n')).toMatch(/cpu-slot-1: reclaimed from pid \d+: past hard deadline/);
    releaseLock({ root }, 'cpu-slot-1');
  });

  it('a live holder inside its deadline blocks the slot and nothing is reclaimed', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('live', Date.now()));
    const lines: string[] = [];
    expect(await acquireSlot(wait({ timeoutMs: 100, reclaimLog: (l) => lines.push(l) }), 'n')).toBeUndefined();
    expect(lines).toEqual([]);
    expect(lockHolder({ root }, 'cpu-slot-1')?.cmd).toBe('live');
    releaseLock({ root }, 'cpu-slot-1');
  });

  it('priority lane: the merge queue never defers, and a dead-pid high ticket is ignored', async () => {
    acquireLock({ root }, `cpu-high-${String(process.ppid)}`, { ...makeOwner('high', Date.now()), pid: process.ppid });
    acquireLock({ root }, 'cpu-slot-1', makeOwner('builder', Date.now()));
    expect(await acquireSlot(wait({ queue: true }), 'mq')).toBe('cpu-slot-q');
    releaseLock({ root }, 'cpu-slot-1');
    releaseLock({ root }, 'cpu-slot-q');
    releaseLock({ root }, `cpu-high-${String(process.ppid)}`, process.ppid);
    acquireLock({ root }, 'cpu-high-999999', { ...makeOwner('dead', Date.now()), pid: 999999 });
    let polls = 0;
    expect(await acquireSlot(wait({ sleep: () => { polls++; return Promise.resolve(); } }), 'n')).toBe('cpu-slot-1');
    expect(polls).toBe(0);
  });

  it('priority lane: a normal waiter defers to a live high waiter, but only for PRIORITY_MAX_DEFER_MS', async () => {
    // A high waiter ticket held by this (live) process but registered under a fake pid name: use the parent pid so it counts as another waiter.
    acquireLock({ root }, `cpu-high-${String(process.ppid)}`, { ...makeOwner('high', Date.now()), pid: process.ppid });
    // Normal waiter, slot free: yields while the high ticket is live, polls until the defer bound, then takes the slot.
    let polls = 0;
    const got = await acquireSlot(wait({ pollMs: 60_000, timeoutMs: 60 * 60_000, sleep: (ms) => { polls++; t += ms; return Promise.resolve(); } }), 'normal');
    expect(got).toBe('cpu-slot-1');
    expect(polls).toBe(PRIORITY_MAX_DEFER_MS / 60_000);
    releaseLock({ root }, 'cpu-slot-1');
    // A high waiter does not defer to a younger high waiter (FIFO within high) and drops its ticket when done.
    releaseLock({ root }, `cpu-high-${String(process.ppid)}`, process.ppid);
    acquireLock({ root }, `cpu-high-${String(process.ppid)}`, { ...makeOwner('high', t + 60_000), pid: process.ppid });
    expect(await acquireSlot(wait({ priority: 'high' }), 'high')).toBe('cpu-slot-1');
    expect(lockHolder({ root }, `cpu-high-${String(process.pid)}`)).toBeUndefined();
  });

  it('slot count parsing', () => {
    expect(slotCount({})).toBe(2);
    expect(slotCount({ TTE_CPU_SLOTS: '0' })).toBe(0);
    expect(slotCount({ TTE_CPU_SLOTS: '1' })).toBe(1);
    expect(slotCount({ TTE_CPU_SLOTS: 'x' })).toBe(2);
    for (const bad of [' ', '0x2', '1e0']) expect(slotCount({ TTE_CPU_SLOTS: bad })).toBe(2);
    expect(slotCount({ TTE_CPU_SLOTS: '0' })).toBe(0);
  });

  it('adaptive 3rd slot only when load1 < 20 and env unset', () => {
    expect(slotCount({}, 19.9)).toBe(3);
    expect(slotCount({}, 20)).toBe(2);
    expect(slotCount({ TTE_CPU_SLOTS: '2' }, 5)).toBe(2);
    expect(slotCount({ TTE_CPU_SLOTS: '1' }, 5)).toBe(1);
    expect(slotCount({}, Number.NaN)).toBe(2);
    expect(slotCount({}, -1)).toBe(2);
    expect(slotCount({})).toBe(2);
  });

  it('with slots=1 a second caller waits until the first releases', async () => {
    expect(await acquireSlot(wait(), 'a')).toBe('cpu-slot-1');
    let polls = 0;
    const second = await acquireSlot(wait({ sleep: () => { if (++polls === 3) releaseLock({ root }, 'cpu-slot-1'); return Promise.resolve(); } }), 'b');
    expect(polls).toBe(3);
    expect(second).toBe('cpu-slot-1');
  });

  it('a waiting caller logs queue position and waited seconds, throttled, and drops its ticket', async () => {
    await acquireSlot(wait(), 'a');
    const lines: string[] = [];
    let polls = 0;
    const got = await acquireSlot(wait({ pollMs: 10_000, timeoutMs: 100_000, logEveryMs: 30_000, log: (m) => lines.push(m),
      sleep: () => { if (++polls === 7) releaseLock({ root }, 'cpu-slot-1'); t += 10_000; return Promise.resolve(); }, now: () => t }), 'b');
    expect(got).toBe('cpu-slot-1');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('queue position 1 of 1');
    expect(lines[0]).toContain('waited 0s');
    expect(lines[1]).toContain('waited 30s');
    expect(lockHolder({ root }, `cpu-wait-${String(process.pid)}`)).toBeUndefined();
  });

  it('queue position counts live earlier waiters; message names the reason', () => {
    expect(queuePosition(root, process.pid)).toEqual({ pos: 1, total: 0 });
    acquireLock({ root }, `cpu-wait-${String(process.pid)}`, makeOwner('x', 5));
    expect(queuePosition(root, process.pid)).toEqual({ pos: 1, total: 1 });
    expect(waitMessage(2, 3, 61_000, 9, 4)).toContain('load1 9.0 > cap 4.0');
    expect(waitMessage(2, 3, 61_000, 1, 4)).toContain('all slots held');
    expect(waitMessage(2, 3, 61_000, 1, 4)).toContain('waited 61s');
  });

  it('wait status lists holders with ages, every 60 s by default; terminated-while-queued line says not a failure', () => {
    expect(WAIT_LOG_MS).toBe(60_000);
    const h = formatHolders([{ name: 'cpu-slot-1', pid: 7, startedAt: 0, cmd: 'pnpm gate:fast' }], 12 * 60_000);
    expect(h).toBe('cpu-slot-1 pid 7 12m (pnpm gate:fast)');
    expect(waitMessage(1, 1, 5000, 1, 4, h)).toContain('holders: cpu-slot-1 pid 7 12m');
    expect(waitMessage(1, 1, 5000, 1, 4)).not.toContain('holders');
    expect(STILL_QUEUED_LINE).toMatch(/still queued.*NOT a gate failure/);
  });

  it('a logged wait line names the live holder', async () => {
    await acquireSlot(wait(), 'holder-cmd');
    const lines: string[] = [];
    let polls = 0;
    await acquireSlot(wait({ log: (m) => lines.push(m), sleep: () => { if (++polls === 2) releaseLock({ root }, 'cpu-slot-1'); return Promise.resolve(); } }), 'b');
    expect(lines[0]).toContain('holders: cpu-slot-1 pid');
    expect(lines[0]).toContain('holder-cmd');
  });

  it('times out (undefined) when the slot stays held', async () => {
    await acquireSlot(wait(), 'a');
    expect(await acquireSlot(wait({ timeoutMs: 50 }), 'b')).toBeUndefined();
  });

  it('two slots allow two holders', async () => {
    expect(await acquireSlot(wait({ slots: 2 }), 'a')).toBe('cpu-slot-1');
    expect(await acquireSlot(wait({ slots: 2 }), 'b')).toBe('cpu-slot-2');
    expect(lockHolder({ root }, 'cpu-slot-2')?.pid).toBe(process.pid);
    expect(acquireLock({ root }, 'cpu-slot-2', makeOwner('c'))).toBe(false);
  });

  it('queue acquire uses the reserved slot when all normal slots are held; non-queue cannot', async () => {
    expect(await acquireSlot(wait({ slots: 2 }), 'a')).toBe('cpu-slot-1');
    expect(await acquireSlot(wait({ slots: 2 }), 'b')).toBe('cpu-slot-2');
    expect(await acquireSlot(wait({ slots: 2, timeoutMs: 50 }), 'builder')).toBeUndefined();
    expect(await acquireSlot(wait({ slots: 2, queue: true }), 'queue')).toBe('cpu-slot-q');
    expect(await acquireSlot(wait({ slots: 2, queue: true, timeoutMs: 50 }), 'queue2')).toBeUndefined();
  });

  it('load guard is pure', () => {
    expect(shouldWaitForLoad(5, 4)).toBe(true);
    expect(shouldWaitForLoad(4, 4)).toBe(false);
    expect(shouldWaitForLoad(99, 0)).toBe(false);
  });

  it('skipLoadWait: load over the cap at start returns undefined without sleeping', async () => {
    let slept = 0;
    const got = await acquireSlot(wait({ cap: 4, load: () => 9, skipLoadWait: true, sleep: () => { slept++; return Promise.resolve(); } }), 'a');
    expect(got).toBeUndefined();
    expect(slept).toBe(0);
  });

  it('skipLoadWait: checked on the first poll only, so load rising during a slot wait does not drop the waiter', async () => {
    await acquireSlot(wait(), 'a');
    const refused: number[] = [];
    let polls = 0;
    const got = await acquireSlot(wait({ cap: 4, load: () => (polls === 1 ? 9 : 1), skipLoadWait: true, onLoadRefusal: (l) => refused.push(l),
      sleep: (ms) => { t += ms; if (++polls === 3) releaseLock({ root }, 'cpu-slot-1'); return Promise.resolve(); } }), 'b');
    expect(got).toBe('cpu-slot-1');
    expect(refused).toEqual([]);
  });

  it('waits while load is above cap, then proceeds', async () => {
    const loads = [9, 9, 1];
    const got = await acquireSlot(wait({ cap: 4, load: () => loads.shift() ?? 0 }), 'a');
    expect(got).toBe('cpu-slot-1');
    expect(loads).toEqual([]);
  });

  it('passthrough when slots=0, CI, or a slot is HELD by an ancestor', () => {
    expect(isPassthrough({ TTE_CPU_SLOTS: '0' })).toBe(true);
    expect(isPassthrough({ TTE_CPU_SLOT_HELD: '1' })).toBe(true);
    expect(isPassthrough({ CI: '1' })).toBe(true);
    expect(isPassthrough({ TTE_CPU_SLOT_SKIP: '1' })).toBe(true);
    expect(isPassthrough({})).toBe(false);
  });

  it('main runs the command: slots=0 and HELD never touch the lock root; normal run sets HELD and releases', async () => {
    expect(await main(node('process.exit(3)'), { TTE_CPU_SLOTS: '0', TTE_CPU_LOCK_ROOT: root })).toBe(3);
    expect(await main(node('process.exit(4)'), { TTE_CPU_SLOT_HELD: '1', TTE_CPU_LOCK_ROOT: root })).toBe(4);
    expect(lockHolder({ root }, 'cpu-slot-1')).toBeUndefined();
    const env = { TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000' };
    expect(await main(node("process.exit(process.env.TTE_CPU_SLOT_HELD === '1' ? 0 : 9)"), env)).toBe(0);
    expect(lockHolder({ root }, 'cpu-slot-1')).toBeUndefined();
  });

  it('decideWait: high load falls back after the short cap, a busy slot waits longer', () => {
    expect(decideWait(30, 21, 10_000)).toBe('wait');
    expect(decideWait(30, 21, 200_000)).toBe('run-manual-fallback');
    expect(decideWait(5, 21, 200_000)).toBe('wait');
    expect(decideWait(5, 21, 31 * 60_000)).toBe('run-manual-fallback');
  });

  it('a wait timeout exits 75, prints one line, and runs neither the wrapped command nor any fallback', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const marker = join(root, 'ran');
    const sh = `require('fs').writeFileSync(${JSON.stringify(marker)}, 'x')`;
    const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30', TTE_CPU_FALLBACK_CMD: process.execPath + ' -e ' + JSON.stringify(sh) };
    const err: string[] = [];
    const out: string[] = [];
    const e = vi.spyOn(process.stderr, 'write').mockImplementation((c) => { err.push(String(c)); return true; });
    const o = vi.spyOn(process.stdout, 'write').mockImplementation((c) => { out.push(String(c)); return true; });
    try {
      expect(await main(['--', process.execPath, '-e', sh], env)).toBe(EXIT_CPU_SLOT_TIMEOUT);
    } finally { e.mockRestore(); o.mockRestore(); }
    expect(existsSync(marker)).toBe(false);
    expect(err.join('')).toMatch(/cpu-slot: wait timed out after \d+ s, command NOT run\n/);
    expect(err.join('')).not.toContain('manual fallback');
    expect(out.join('')).toBe('');
  });

  it('a load refusal names load1 and the cap, says it did not wait, and gives no wait time', async () => {
    fakeLoad.load1 = 29.8;
    const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '15' };
    const err: string[] = [];
    const e = vi.spyOn(process.stderr, 'write').mockImplementation((c) => { err.push(String(c)); return true; });
    try {
      expect(await main(node('process.exit(0)'), env)).toBe(EXIT_CPU_SLOT_TIMEOUT);
    } finally { e.mockRestore(); }
    expect(err.join('')).toContain('cpu-slot: load1 29.8 > cap 15.0, did not wait, command NOT run\n');
    expect(err.join('')).not.toMatch(/timed out|after \d+ s/);
    expect(classifyGate(EXIT_CPU_SLOT_TIMEOUT, err.join(''))).toBe('load-refusal');
  });

  it('a load-wait timeout prints the 180 s actually waited, not the 30 min slot timeout', async () => {
    fakeLoad.load1 = 29.8;
    fakeClock.now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => fakeClock.now ?? 0);
    const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '15', TTE_CPU_LOAD_WAIT: '1' };
    const err: string[] = [];
    const e = vi.spyOn(process.stderr, 'write').mockImplementation((c) => { err.push(String(c)); return true; });
    try {
      expect(await main(node('process.exit(0)'), env)).toBe(EXIT_CPU_SLOT_TIMEOUT);
    } finally { e.mockRestore(); }
    expect(err.join('')).toContain('cpu-slot: wait timed out after 180 s, command NOT run\n');
    expect(classifyGate(EXIT_CPU_SLOT_TIMEOUT, err.join(''))).toBe('cpu-timeout');
  });

  it('oldestHolderLine names the longest-running holder with command and age', () => {
    const h = [{ name: 'cpu-slot-2', pid: 2, startedAt: 9_000_000, cmd: 'new' }, { name: 'cpu-slot-1', pid: 1, startedAt: 0, cmd: 'tsx sim:match --tournament' }];
    expect(oldestHolderLine(h, 95 * 60_000)).toBe('cpu-slot: oldest holder: cpu-slot-1 pid 1 up 95m (tsx sim:match --tournament)');
    expect(oldestHolderLine([], 0)).toBe('');
  });

  it('main exits 75 when every slot is held and no fallback is configured', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const env = { TTE_CPU_FALLBACK_CMD: '', TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '30' };
    expect(await main(node('process.exit(0)'), env)).toBe(75);
  });

  it('a waiting gate is dropped (CANCELLED, no run) once its branch is merged or queued; keeps waiting otherwise', async () => {
    await acquireSlot(wait(), 'a');
    const reasons: (string | undefined)[] = [undefined, undefined, 'branch x is already merged into main'];
    const seen: string[] = [];
    const got = await acquireSlot(wait({ timeoutMs: 100_000, cancel: () => reasons.shift(), onCancel: (r) => seen.push(r) }), 'b');
    expect(got).toBe(CANCELLED);
    expect(reasons).toEqual([]);
    expect(seen).toEqual(['branch x is already merged into main']);
    expect(lockHolder({ root }, 'cpu-slot-1')?.pid).toBe(process.pid);
  });

  it('a queue-lane waiter (reserved slot held) is also dropped on cancel, and leaves no wait ticket', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('held1', Date.now()));
    acquireLock({ root }, 'cpu-slot-q', makeOwner('held', Date.now()));
    const reasons: (string | undefined)[] = [undefined, 'branch q is already in the merge queue'];
    const seen: string[] = [];
    const got = await acquireSlot(wait({ queue: true, timeoutMs: 100_000, cancel: () => reasons.shift(), onCancel: (r) => seen.push(r) }), 'q');
    expect(got).toBe(CANCELLED);
    expect(reasons).toEqual([]);
    expect(seen).toEqual(['branch q is already in the merge queue']);
    expect(lockHolder({ root }, `cpu-wait-${String(process.pid)}`)).toBeUndefined();
    expect(lockHolder({ root }, 'cpu-slot-q')?.pid).toBe(process.pid);
  });

  it('main exits 76 without running the command when cancel fires', async () => {
    acquireLock({ root }, 'cpu-slot-1', makeOwner('x'));
    const env = { TTE_CPU_SLOTS: '1', TTE_CPU_LOCK_ROOT: root, TTE_CPU_LOAD_CAP: '100000', TTE_CPU_SLOT_POLL_MS: '5', TTE_CPU_SLOT_TIMEOUT_MS: '100000' };
    vi.spyOn(cancelMod, 'makeCancelProbe').mockReturnValue(() => 'branch x is already in the merge queue');
    expect(await main(node('process.exit(0)'), env)).toBe(EXIT_CPU_SLOT_CANCELLED);
  });

  it('cancelReason: merged (not at main tip) or queued cancels; main, tip, done rows and the queue caller do not', () => {
    const base = { branch: 'b', headSha: 'h', mainSha: 'm', headInMain: false, queueText: '', isQueueCaller: false };
    const row = (done: boolean): string => `- [${done ? 'x' : ' '}] b | id | risk:normal | wt:/w | head:h | gate:none | added:t\n`;
    expect(cancelReason(base)).toBeUndefined();
    expect(cancelReason({ ...base, headInMain: true })).toBe('branch b is already merged into main (gate skipped, not a failure)');
    expect(cancelReason({ ...base, headInMain: true, headSha: 'm' })).toBeUndefined();
    expect(cancelReason({ ...base, queueText: row(false) })).toContain('merge queue');
    expect(cancelReason({ ...base, queueText: row(true) })).toBeUndefined();
    expect(cancelReason({ ...base, queueText: row(false), isQueueCaller: true })).toBeUndefined();
    expect(cancelReason({ ...base, branch: 'main', headInMain: true })).toBeUndefined();
    expect(cancelReason({ ...base, branch: '', headInMain: true })).toBeUndefined();
  });
});

describe('loadWaitDefault (gate-commit-wait-for-slot-default)', () => {
  const gate = ['tsx', 'tools/ci/gate.ts', 'commit'];
  const wt = '/repo/.claude/worktrees/agent-x';
  it('waits by default for gate commit in a builder worktree', () => { expect(loadWaitDefault(gate, wt, {})).toBe(true); });
  it('TTE_CPU_LOAD_WAIT=0 opts out, =1 forces the wait anywhere', () => {
    expect(loadWaitDefault(gate, wt, { TTE_CPU_LOAD_WAIT: '0' })).toBe(false);
    expect(loadWaitDefault(gate, '/repo', { TTE_CPU_LOAD_WAIT: '1' })).toBe(true);
  });
  it('nightly (main checkout), merge queue and other commands are unchanged', () => {
    expect(loadWaitDefault(gate, '/repo', {})).toBe(false);
    expect(loadWaitDefault(gate, wt, { TTE_CPU_SLOT_QUEUE: '1' })).toBe(false);
    expect(loadWaitDefault(['tsx', 'tools/ci/gate-fast.ts'], wt, {})).toBe(false);
  });
});

describe('cpu-slot fallback is not a gate (cpu-slot-fallback-not-a-gate)', () => {
  const gate = ['tsx', 'tools/ci/gate.ts', 'commit'];
  const wt = '/repo/.claude/worktrees/agent-x';
  it('builder worktree gate:commit waits long (one constant), others keep the short cap', () => {
    expect(CPU_BUILDER_LOAD_WAIT_MS).toBe(25 * 60_000);
    expect(loadWaitMs(gate, wt, {})).toBe(CPU_BUILDER_LOAD_WAIT_MS);
    expect(loadWaitMs(gate, '/repo', {})).toBe(CPU_LOAD_WAIT_MS);
    expect(loadWaitMs(gate, wt, { TTE_CPU_LOAD_WAIT: '1' })).toBe(CPU_BUILDER_LOAD_WAIT_MS);
    expect(loadWaitMs(gate, wt, { TTE_CPU_LOAD_WAIT: '0' })).toBe(CPU_LOAD_WAIT_MS);
    expect(loadWaitMs(gate, wt, { TTE_CPU_SLOT_QUEUE: '1' })).toBe(CPU_LOAD_WAIT_MS);
  });
  it('the not-full code is distinct from every other table code', () => {
    expect(GATE_CPU_FALLBACK_NOT_FULL).toBe(77);
    const all = [...RC_TABLE.map((e) => e.code), ...MQ_ADD_CODES.map((e) => e.code), 75, 76, 124, 125];
    expect(all).not.toContain(GATE_CPU_FALLBACK_NOT_FULL);
    expect(GATE_CODES.map((c) => c.code)).toContain(77);
    const g = GATE_CODES.map((c) => c.code);
    expect(new Set(g).size).toBe(g.length);
    for (const c of g.filter((x) => x === 77)) expect(RC_TABLE.some((e) => e.code === c) || MQ_ADD_CODES.some((e) => e.code === c)).toBe(false);
  });
});

describe('merge:queue never requires the full gate', () => {
  it('merge-queue.ts does not set TTE_REQUIRE_FULL_GATE (a fallback 77 would revert every merge)', () => {
    expect(readFileSync('tools/ci/merge-queue.ts', 'utf8')).not.toContain('TTE_REQUIRE_FULL_GATE');
  });
});

describe('cpu-slot entry has no top-level await (exit 13 unsettled-await deadlock)', () => {
  it('runs main() via .then, so a dynamic import that cycles back to cpu-slot.ts cannot deadlock', () => {
    const src = readFileSync('tools/ci/cpu-slot.ts', 'utf8');
    expect(src).not.toMatch(/process\.exit\(await /);
    expect(src).toMatch(/void main\(process\.argv\.slice\(2\)\)\.then\(/);
  });
});

describe('loadCapOf', () => {
  it('parses plain decimals, else 1.5 * cores; 0 disables', () => {
    for (const bad of [' ', 'abc', '0x10', '1e1', '']) expect(loadCapOf({ TTE_CPU_LOAD_CAP: bad }, 8)).toBe(12);
    expect(loadCapOf({}, 8)).toBe(12);
    expect(loadCapOf({ TTE_CPU_LOAD_CAP: '0' }, 8)).toBe(0);
    expect(loadCapOf({ TTE_CPU_LOAD_CAP: '2.5' }, 8)).toBe(2.5);
  });
});
