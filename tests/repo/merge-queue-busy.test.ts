import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { lockRootFor, mergeLockBusy, withMergeLock } from '../../tools/ci/merge-queue-pure';

const dirs: string[] = [];
const root = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'tte-mq-busy-'));
  dirs.push(d);
  const r = lockRootFor(d);
  mkdirSync(r, { recursive: true });
  return r;
};
afterEach(() => { dirs.splice(0).forEach((d) => { rmSync(d, { recursive: true, force: true }); }); });

describe('mergeLockBusy (merge:queue --busy)', () => {
  it('is true while the merge lock is held and false otherwise', () => {
    const o = { root: root() };
    expect(mergeLockBusy(o)).toBe(false);
    let during = false;
    withMergeLock(o, 'x', () => { during = mergeLockBusy(o); });
    expect(during).toBe(true);
    expect(mergeLockBusy(o)).toBe(false);
  });
  it('treats a dead owner pid and a 4 h old lock as not busy', () => {
    const o = { root: root() };
    withMergeLock(o, 'x', () => {
      expect(mergeLockBusy(o, Date.now(), () => false)).toBe(false);
      expect(mergeLockBusy(o, Date.now() + 5 * 3_600_000)).toBe(false);
    });
  });
  it('ignores a process whose arguments merely contain "merge-queue"', () => {
    const o = { root: root() };
    const p = spawn('sleep', ['30', 'merge-queue']);
    try {
      expect(mergeLockBusy(o)).toBe(false);
    } finally {
      p.kill();
    }
  });
});
