import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isStaleCheck, worktreeCheckLines } from '../../tools/ci/pc-gate-worktree-checks';

const NOW = new Date(2026, 11, 22, 12, 0, 0).getTime();

describe('pc-gate stale builder checks', () => {
  it('isStaleCheck reads the job id timestamp', () => {
    expect(isStaleCheck('raw-20261219-025306-unit-738263', NOW)).toBe(true);
    expect(isStaleCheck('raw-20261222-110000-unit-1', NOW)).toBe(false);
    expect(isStaleCheck('odd-id', NOW)).toBe(false);
    expect(isStaleCheck('odd-id', NOW, NOW - 3 * 86400000)).toBe(true);
  });
  it('a 3 day old record is STALE (once with a seen file), a 1 h old one is RUNNING', () => {
    const root = join(process.cwd(), '.scratch', 'stale-wtc');
    for (const [n, job] of [['new', 'raw-20261222-110000-unit-2'], ['old', 'raw-20261219-025306-unit-1']] as const) {
      mkdirSync(join(root, n, '.scratch'), { recursive: true });
      writeFileSync(join(root, n, '.scratch', 'cb.log'), `gate: submitted ${job} for abc\n`);
    }
    const seen = join(root, 'seen.txt');
    writeFileSync(seen, '');
    expect(worktreeCheckLines(root, seen, NOW)).toEqual([
      'pc-gate: worktree new: check RUNNING job raw-20261222-110000-unit-2 for abc',
      'pc-gate: worktree old: check STALE (>24h, not collected) job raw-20261219-025306-unit-1 for abc',
    ]);
    expect(worktreeCheckLines(root, seen, NOW)).toEqual([
      'pc-gate: worktree new: check RUNNING job raw-20261222-110000-unit-2 for abc',
    ]);
  });
});
