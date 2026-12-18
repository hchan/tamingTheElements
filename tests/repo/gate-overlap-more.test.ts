import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { overlapGates } from '../../tools/ci/gate-overlap';

const DEAD = 2 ** 22 + 12345;

function withRoot(fn: (root: string) => void): void {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const root = mkdtempSync(join(process.cwd(), '.scratch', 'overlap-more-'));
  try { fn(root); } finally { rmSync(root, { recursive: true, force: true }); }
}
function lock(root: string, dirName: string, pid?: number): void {
  mkdirSync(join(root, dirName));
  if (pid !== undefined) writeFileSync(join(root, dirName, 'owner.json'), JSON.stringify({ pid, startedAt: Date.now(), cmd: 'x' }));
}

describe('overlapGates details', () => {
  it('is 0 for an empty root', () => {
    withRoot((root) => { expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root })).toBe(0); });
  });
  it('ignores entries that are not exactly cpu-slot-<name>.lock', () => {
    withRoot((root) => {
      lock(root, 'xcpu-slot-1.lock', process.pid);
      lock(root, 'cpu-slot-2.lock.reclaim-1', process.pid);
      lock(root, 'cpu-slot-3', process.pid);
      lock(root, 'cpu-slot-.lock', process.pid);
      lock(root, 'other-4.lock', process.pid);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root })).toBe(0);
    });
  });
  it('does not double count prefixed or suffixed junk that maps onto a live slot name', () => {
    withRoot((root) => {
      lock(root, 'cpu-slot-1.lock', process.pid);
      lock(root, 'xcpu-slot-1.lock', process.pid);
      lock(root, 'cpu-slot-1.lock.reclaim-9', process.pid);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root })).toBe(1);
    });
  });
  it('counts names with dashes, underscores and digits', () => {
    withRoot((root) => {
      lock(root, 'cpu-slot-a-b_1.lock', process.pid);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root })).toBe(1);
    });
  });
  it('does not count a lock with no owner file or a dead owner', () => {
    withRoot((root) => {
      lock(root, 'cpu-slot-1.lock');
      lock(root, 'cpu-slot-2.lock', DEAD);
      lock(root, 'cpu-slot-3.lock', 0);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root })).toBe(0);
    });
  });
  it('excludes only the caller slot named in TTE_CPU_SLOT_NAME', () => {
    withRoot((root) => {
      lock(root, 'cpu-slot-1.lock', process.pid);
      lock(root, 'cpu-slot-2.lock', process.pid);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root, TTE_CPU_SLOT_NAME: 'cpu-slot-2' })).toBe(1);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: root, TTE_CPU_SLOT_NAME: 'cpu-slot-9' })).toBe(2);
    });
  });
  it('uses TTE_CPU_SLOT_ROOT when TTE_CPU_LOCK_ROOT is absent, and LOCK_ROOT wins when both are set', () => {
    withRoot((root) => {
      const other = join(root, 'other');
      mkdirSync(other);
      lock(root, 'cpu-slot-1.lock', process.pid);
      lock(other, 'cpu-slot-1.lock', process.pid);
      lock(other, 'cpu-slot-2.lock', process.pid);
      expect(overlapGates(process.cwd(), { TTE_CPU_SLOT_ROOT: root })).toBe(1);
      expect(overlapGates(process.cwd(), { TTE_CPU_SLOT_ROOT: root, TTE_CPU_LOCK_ROOT: other })).toBe(2);
    });
  });
  it('falls back to <git-common-dir>/tte-cpu-slots', () => {
    withRoot((dir) => {
      execFileSync('git', ['init', '-q', dir], { timeout: 30_000 });
      const slots = join(dir, '.git', 'tte-cpu-slots');
      mkdirSync(slots);
      lock(slots, 'cpu-slot-1.lock', process.pid);
      lock(slots, 'cpu-slot-2.lock', process.pid);
      expect(overlapGates(dir, {})).toBe(2);
    });
  });
  it('is -1 when the root cannot be read or git fails', () => {
    withRoot((dir) => {
      expect(overlapGates(dir, { TTE_CPU_LOCK_ROOT: join(dir, 'nope') })).toBe(-1);
      expect(overlapGates(join(dir, 'no-such-cwd'), {})).toBe(-1);
    });
  });
});
