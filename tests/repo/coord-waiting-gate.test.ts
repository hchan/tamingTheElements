import { describe, expect, it } from 'vitest';
import { waitingJob, waitingOnGate, waitingOnGateText } from '../../tools/ci/coord-waiting-gate';
import { tick, type Runner } from '../../tools/ci/coord-tick';

const SUB = 'check:pc: submitted raw-1-unit-abc (tsc, eslint)\n';
describe('coord:show waiting on gate', () => {
  it('a submitted line with no exit line is waiting; with an exit line it is not', () => {
    expect(waitingJob(SUB)).toBe('raw-1-unit-abc');
    expect(waitingJob(`${SUB}check:pc ran on: PC (job raw-1) -> exit 0\nexit 0\n`)).toBeNull();
    expect(waitingJob('nothing yet')).toBeNull();
  });
  it('lists only waiting worktrees, separately labelled', () => {
    const trees = [{ path: '/a', branch: 'wa' }, { path: '/b', branch: 'wb' }, { path: '/c', branch: 'wc' }] as never;
    const read = (f: string): string => {
      if (f.startsWith('/a/')) return SUB;
      if (f.startsWith('/b/')) return `${SUB}exit 1\n`;
      throw new Error('ENOENT');
    };
    expect(waitingOnGate(trees, read)).toEqual(['wa | raw-1-unit-abc | waiting on gate (not a free slot)']);
    expect(waitingOnGateText([] as never, read)).toBe('(none)');
  });
});

describe('coord:tick high load', () => {
  const run: Runner = () => ({ code: 0, out: 'x' });
  it('prints exactly one line at load1 30', () => {
    const l = tick({ run, load1: () => 30, mergesSinceLastTick: () => 0 });
    expect(l).toEqual(['load 30.0: no launch, no merges']);
  });
  it('prints the full summary below 28', () => {
    expect(tick({ run, load1: () => 27.9, mergesSinceLastTick: () => 0 }).length).toBeGreaterThan(1);
  });
});
