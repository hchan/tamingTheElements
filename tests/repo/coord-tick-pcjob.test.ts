import { describe, expect, it } from 'vitest';
import { pcJobLine } from '../../tools/ci/coord-tick-pcjob';
import { tick, STEPS, type Runner } from '../../tools/ci/coord-tick';

const HEAD = 'Running 1900 tests using 1 worker\n';
const T = (n: number, s: string): string => `  ✓  ${String(n)} [chromium] › a.spec.ts:3:1 › title ${String(n)} (${s})\n`;

describe('pcJobLine', () => {
  it('shows done/total, rate and eta from a partial log', () => {
    const log = HEAD + T(1, '30s') + T(2, '30s') + T(3, '1m') + '  ✘  4 [chromium] › a.spec.ts › red (60.0s)\n';
    expect(pcJobLine(log)).toBe('pc job: 4/1900 tests, 1/min, eta 1422m');
  });
  it('without a Running line shows only done and rate', () => {
    expect(pcJobLine(T(319, '43.7s') + T(320, '16.3s'))).toBe('pc job: 320 tests, 2/min');
  });
  it('is silent when nothing parses or the log is missing', () => {
    expect(pcJobLine(HEAD)).toBeUndefined();
    expect(pcJobLine('')).toBeUndefined();
    expect(pcJobLine(null)).toBeUndefined();
    expect(pcJobLine('\u0000garbage ✓ 1 (x)')).toBeUndefined();
  });
  it('a finished job has no eta', () => {
    expect(pcJobLine('Running 2 tests using 1 worker\n' + T(1, '30s') + T(2, '30s'))).toBe('pc job: 2/2 tests, 2/min');
  });
});

describe('tick PC line', () => {
  const run: Runner = (cmd) => ({ code: 0, out: cmd === STEPS.probe ? 'pc up' : cmd === STEPS.gate ? 'pc-gate pending abc' : cmd === STEPS.next ? '3 launchable' : '' });
  const base = { run, load1: () => 1, mergesSinceLastTick: () => 0 };
  it('folds the job progress into the PC line and never throws', () => {
    const lines = tick({ ...base, pcJobLog: () => HEAD + T(1, '30s') });
    expect(lines.find((l) => l.startsWith('pc: '))).toContain('| pc job: 1/1900 tests');
    const bad = tick({ ...base, pcJobLog: () => { throw new Error('boom'); } });
    expect(bad.find((l) => l.startsWith('pc: '))).not.toContain('pc job');
  });
});
