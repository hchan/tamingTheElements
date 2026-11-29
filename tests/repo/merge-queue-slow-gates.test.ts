import { describe, expect, it } from 'vitest';
import { lockHolderSummary, orderQueue, slowCheckLine, waitForLoad } from '../../tools/ci/merge-queue-pure';

describe('slow check log', () => {
  it('logs slug, step and seconds only over 5 minutes', () => {
    expect(slowCheckLine('b', 'pnpm gate:fast', 300000)).toBeUndefined();
    expect(slowCheckLine('b', 'pnpm gate:fast', 301000)).toMatch(/SLOW check b step "pnpm gate:fast" took 301s/);
  });
});

describe('lock holder summary', () => {
  it('shows holder and age', () => {
    expect(lockHolderSummary({ pid: 7, cmd: 'merge:queue x', startedAt: 1000 }, 1000 + 185000)).toBe('pid 7 (merge:queue x) held 3m05s');
    expect(lockHolderSummary({ pid: 7, cmd: 'c', startedAt: 0 }, 9000)).toBe('pid 7 (c) held 9s');
    expect(lockHolderSummary(undefined, 0)).toBeUndefined();
  });
});

describe('queue ordering', () => {
  it('serves newest-ready first', () => {
    expect(orderQueue([{ branch: 'a', readyAt: 1 }, { branch: 'b', readyAt: 3 }, { branch: 'c', readyAt: 2 }]).map((i) => i.branch)).toEqual(['b', 'c', 'a']);
  });
  it('serves sweep merges only when no regular item waits', () => {
    const q = [{ branch: 's', readyAt: 9, sweep: true }, { branch: 'a', readyAt: 1 }];
    expect(orderQueue(q).map((i) => i.branch)).toEqual(['a']);
    expect(orderQueue([q[0] as (typeof q)[0]]).map((i) => i.branch)).toEqual(['s']);
  });
});

describe('cheap check load wait', () => {
  it('waits while load1 >= 28 and runs once it drops', async () => {
    const loads = [40, 30, 27];
    const logs: string[] = [];
    let slept = 0;
    const ok = await waitForLoad({ readLoad: () => loads.shift() ?? 0, sleep: () => { slept++; return Promise.resolve(); }, log: (l) => logs.push(l) });
    expect(ok).toBe(true);
    expect(slept).toBe(2);
    expect(logs).toHaveLength(2);
  });
  it('does not wait below the cap and gives up after the bound', async () => {
    let slept = 0;
    expect(await waitForLoad({ readLoad: () => 5, sleep: () => { slept++; return Promise.resolve(); }, log: () => undefined })).toBe(true);
    expect(slept).toBe(0);
    const logs: string[] = [];
    expect(await waitForLoad({ readLoad: () => 99, sleep: () => { slept++; return Promise.resolve(); }, log: (l) => logs.push(l) }, 28, 30000, 15000)).toBe(false);
    expect(slept).toBe(2);
    expect(logs.at(-1)).toMatch(/running the check anyway/);
  });
});
