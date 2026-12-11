import { describe, expect, it } from 'vitest';
import { parseLaunchctlList } from '../../tools/ci/nightly-install';

describe('parseLaunchctlList', () => {
  it('skips the PID Status Label header row', () => {
    const out = parseLaunchctlList('PID\tStatus\tLabel\n123\t0\tdev.tte.a\n');
    expect([...out]).toEqual(['dev.tte.a']);
    expect(out.has('Label')).toBe(false);
  });

  it('takes the third column for tab and space separated rows', () => {
    const out = parseLaunchctlList('-\t0\tdev.tte.tab\n 42   0   dev.tte.space \n');
    expect([...out].sort()).toEqual(['dev.tte.space', 'dev.tte.tab']);
  });

  it('ignores blank and short lines', () => {
    const out = parseLaunchctlList('\n   \n123\n123\t0\n-\t0\tdev.tte.ok\n\n');
    expect([...out]).toEqual(['dev.tte.ok']);
  });

  it('returns a Set with duplicates merged', () => {
    const out = parseLaunchctlList('1\t0\tdev.tte.x\n-\t0\tdev.tte.x\n2\t0\tdev.tte.y\n');
    expect(out).toBeInstanceOf(Set);
    expect(out.size).toBe(2);
    expect([...out].sort()).toEqual(['dev.tte.x', 'dev.tte.y']);
  });

  it('returns an empty Set for empty output', () => {
    expect(parseLaunchctlList('').size).toBe(0);
  });
});
