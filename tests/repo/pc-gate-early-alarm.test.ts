import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { stalledAlarms } from '../../tools/ci/pc-gate-notify';
import { emitStalledAlarms, main, statusFile, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
let dir: string;
let file: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-early-')); file = join(dir, 'notify.log'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function deps(now: () => Date, over: Partial<Deps> = {}): Deps {
  const q: GateQueue = {
    ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(undefined),
    queued: () => Promise.resolve(true), fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
  };
  return { env: { TTE_GATE_NOTIFY_FILE: file }, repo: dir, dir, now, mainSha: () => 'main1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: () => undefined, ...over };
}
const store = (o: Record<string, unknown>): void => {
  writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, rawId: null, jobId: null, updatedAt: '', failure: null, failed: [], ...o }));
};
const lines = (): string[] => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
const stalled = (): string[] => lines().filter((l) => l.includes('stage=stalled'));
const submittedAt = at(12, 1).getTime();

describe('stalledAlarms (pure)', () => {
  const st = { ...EMPTY_STATUS, sha: 'main1', state: 'pass' as const };
  it('quiet when healthy', () => {
    expect(stalledAlarms({ now: at(12, 50), localOffsetMin: 0, mainSha: 'main1', status: { ...st, lastSubmitAt: submittedAt } })).toEqual([]);
  });
  it('quiet in the nightly window', () => {
    expect(stalledAlarms({ now: at(23, 50), localOffsetMin: 0, mainSha: 'm', status: { ...st, notRunStreak: 5 } })).toEqual([]);
  });
});

describe('early gate alarms', () => {
  it('notRunStreak 2 writes exactly one stalled line', () => {
    store({ state: 'not-run', sha: 'main1', notRunStreak: 2, lastSubmitAt: submittedAt });
    emitStalledAlarms(deps(() => at(12, 10)));
    expect(stalled()).toHaveLength(1);
    expect(stalled()[0]).toContain('notRunStreak');
  });
  it('a job pending 51 min writes one stalled line', () => {
    store({ state: 'pending', sha: 'main1', pendingSince: at(12, 0).getTime() - 0, lastSubmitAt: submittedAt });
    emitStalledAlarms(deps(() => at(12, 51)));
    expect(stalled()).toHaveLength(1);
    expect(stalled()[0]).toContain('pending 51 min');
  });
  it('an open red older than 60 min writes one red-streak stalled line, once per slot', () => {
    store({ state: 'red', sha: 'main1', failed: ['test'], firstRedSha: 'aaaaaaa1111', lastGreenSha: 'bbbbbbb2222', redSince: at(11, 0).getTime(), lastSubmitAt: submittedAt });
    emitStalledAlarms(deps(() => at(12, 10)));
    emitStalledAlarms(deps(() => at(12, 20)));
    expect(stalled()).toHaveLength(1);
    expect(stalled()[0]).toContain('red for 70 min since aaaaaaa (failed: test), last green bbbbbbb');
  });
  it('an open red younger than 60 min is quiet', () => {
    store({ state: 'red', sha: 'main1', failed: ['test'], firstRedSha: 'aaaaaaa1111', redSince: at(11, 30).getTime(), lastSubmitAt: submittedAt });
    emitStalledAlarms(deps(() => at(12, 10)));
    expect(stalled()).toHaveLength(0);
  });
  it('pending 49 min is quiet', () => {
    store({ state: 'pending', sha: 'main1', pendingSince: at(12, 0).getTime(), lastSubmitAt: submittedAt });
    emitStalledAlarms(deps(() => at(12, 49)));
    expect(stalled()).toHaveLength(0);
  });
  it('clock at :46 with no submit this slot writes one stalled line', () => {
    store({ state: 'pass', sha: 'old', lastSubmitAt: at(11, 5).getTime() });
    emitStalledAlarms(deps(() => at(12, 46)));
    expect(stalled()).toHaveLength(1);
    expect(stalled()[0]).toContain('no gate submitted this slot');
  });
  it('a second tick in the same slot adds no duplicate, the next slot may alarm again', () => {
    store({ state: 'pass', sha: 'old', lastSubmitAt: at(11, 5).getTime() });
    emitStalledAlarms(deps(() => at(12, 46)));
    emitStalledAlarms(deps(() => at(12, 52)));
    expect(stalled()).toHaveLength(1);
    emitStalledAlarms(deps(() => at(13, 47)));
    expect(stalled()).toHaveLength(2);
  });
  it('the watchdog exit writes one RED stage=watchdog line, once per slot', async () => {
    store({ state: 'pass', sha: 'main1', lastSubmitAt: submittedAt });
    let code: number | undefined;
    const never = (): Promise<string | undefined> => new Promise(() => undefined);
    const d = deps(() => at(12, 5), { env: { TTE_GATE_NOTIFY_FILE: file, TTE_TICK_MAX_MS: '20' }, pcDown: never, exit: (c) => { code = c; } });
    void main(['tick'], d);
    await new Promise((r) => setTimeout(r, 120));
    expect(code).toBe(124);
    expect(lines().filter((l) => l.includes('stage=watchdog'))).toHaveLength(1);
    emitStalledAlarms(d, 20);
    expect(lines().filter((l) => l.includes('stage=watchdog'))).toHaveLength(1);
  });
});
