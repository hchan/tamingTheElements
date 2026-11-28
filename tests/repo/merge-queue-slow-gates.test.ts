import { describe, expect, it } from 'vitest';
import { lockHolderSummary, orderQueue, slowCheckLine } from '../../tools/ci/merge-queue-pure';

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
