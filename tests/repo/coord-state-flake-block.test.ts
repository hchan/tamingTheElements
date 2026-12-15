import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cpuSlotText, flakeBlock, mergeRunnerText } from '../../tools/ci/coord-state';
import { lockPath } from '../../tools/ci/gate-locks';
import { lockRootFor, MERGE_LOCK } from '../../tools/ci/merge-queue-pure';

const e = (runs: number, passes: number, lastRun: string) => ({ runs, passes, lastRun, p90Ms: 1 });

describe('coord-state flakeBlock', () => {
  it('reports no data for an empty or zero-run ledger', () => {
    expect(flakeBlock({})).toBe('no flake data');
    expect(flakeBlock({ 'a.spec.ts: t': e(0, 0, '2026-12-01') })).toBe('no flake data');
  });
  it('rolls up per spec, sorts by pass rate, more runs first, then name, keeps 3, uses the latest lastRun date', () => {
    const out = flakeBlock({
      'a.spec.ts: one': e(5, 5, '2026-12-01T10:00:00Z'),
      'b.spec.ts: one': e(4, 2, '2026-12-02T10:00:00Z'),
      'b.spec.ts: two': e(4, 2, '2026-12-05T10:00:00Z'),
      'c.spec.ts: one': e(10, 5, '2026-12-03T10:00:00Z'),
      'd.spec.ts: one': e(10, 5, '2026-12-04T10:00:00Z'),
      'e.spec.ts: one': e(1, 1, '2026-12-06T10:00:00Z'),
    }).split('\n');
    expect(out).toEqual(['c.spec.ts  5/10  2026-12-03', 'd.spec.ts  5/10  2026-12-04', 'b.spec.ts  4/8  2026-12-05']);
  });
});

describe('coord-state cpuSlotText and mergeRunnerText', () => {
  let common: string;
  beforeEach(() => { mkdirSync(join(process.cwd(), '.scratch'), { recursive: true }); common = mkdtempSync(join(process.cwd(), '.scratch', 'cs-')); });
  afterEach(() => { rmSync(common, { recursive: true, force: true }); });
  const owner = (dir: string, o: object): void => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'owner.json'), JSON.stringify(o)); };
  const NOW = 10_000_000;

  it('cpuSlotText lists only live holders and waiters with slug and age', () => {
    const root = join(common, 'tte-cpu-slots');
    owner(join(root, 'cpu-slot-1.lock'), { pid: 11, cwd: '/w/alpha', startedAt: NOW - 5 * 60_000, cmd: 'x' });
    owner(join(root, 'cpu-slot-2.lock'), { pid: 22, cwd: '/w/dead', startedAt: NOW, cmd: 'x' });
    owner(join(root, 'cpu-wait-33.lock'), { pid: 33, cwd: '/w/beta', startedAt: NOW - 60_000, cmd: 'x' });
    const text = cpuSlotText(common, NOW, (p) => p !== 22);
    expect(text.split('\n')).toEqual(['holders 1, waiting 1', '  held: cpu-slot-1 alpha 5m', '  wait: cpu-wait-33 beta 1m']);
  });
  it('cpuSlotText with no directory reports zero', () => {
    expect(cpuSlotText(common, NOW, () => true)).toBe('holders 0, waiting 0');
  });
  it('mergeRunnerText names a live holder branch, ignores a dead one, and lists nothing queued', () => {
    owner(lockPath(lockRootFor(common), MERGE_LOCK), { pid: 44, cwd: '/w/x', startedAt: NOW, cmd: 'merge:queue my-branch' });
    const live = mergeRunnerText(common, NOW, () => true);
    expect(live).toContain('merging: my-branch (pid 44,');
    expect(live).toContain('queued: (none)');
    expect(mergeRunnerText(common, NOW, () => false)).toContain('merging: (none)');
  });
});
