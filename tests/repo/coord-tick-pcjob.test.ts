import { describe, expect, it } from 'vitest';
import { pcJobLine, pcJobStall, SETUP_ALLOWANCE_S, STALL_MARGIN_S, MIN_STALL_BASE_S } from '../../tools/ci/coord-tick-pcjob';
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

describe('pcJobStall', () => {
  const START = 1_000_000;
  const log = HEAD + T(1, '30s') + T(2, '30s') + '     3 [chromium] › slow.spec.ts:9:1 › frozen title\n';
  const at = (idleS: number): number => START + (SETUP_ALLOWANCE_S + 60 + idleS) * 1000;
  it('a healthy run is not stalled', () => {
    expect(pcJobStall(log, START, at(30))?.stalled).toBe(false);
    expect(pcJobLine(log, START, at(30))).not.toContain('STALLED');
  });
  it('a frozen run prints STALLED idle and the current spec', () => {
    const idle = MIN_STALL_BASE_S + STALL_MARGIN_S + 120;
    const line = pcJobLine(log, START, at(idle)) ?? '';
    expect(line).toContain(`STALLED idle ${String(Math.round(idle / 60))}m`);
    expect(line).toContain('now slow.spec.ts:9:1 › frozen title');
  });
  it('a longer timeout seen in the log raises the limit', () => {
    const l = log + 'Error: Test timeout of 1800000ms exceeded.\n';
    expect(pcJobStall(l, START, at(MIN_STALL_BASE_S + STALL_MARGIN_S + 120))?.stalled).toBe(false);
  });
  it('missing start time or unreadable log adds nothing and never throws', () => {
    expect(pcJobStall(log, null, at(9999))).toBeUndefined();
    expect(pcJobStall(null, START, at(9999))).toBeUndefined();
    expect(pcJobLine(log, undefined, 5)).toBe(pcJobLine(log));
    expect(pcJobLine(log, Number.NaN, Number.NaN)).toBe(pcJobLine(log));
  });
  it('tick keeps the PC line to one line', () => {
    const run: Runner = (cmd) => ({ code: 0, out: cmd === STEPS.probe ? 'pc up' : cmd === STEPS.gate ? 'pc-gate pending abc' : '' });
    const lines = tick({ run, load1: () => 1, mergesSinceLastTick: () => 0, pcJobLog: () => log, pcJobStartMs: () => START, now: () => at(5000) });
    expect(lines.filter((l) => l.startsWith('pc: ')).length).toBe(1);
    expect(lines.find((l) => l.startsWith('pc: '))).toContain('STALLED idle');
  });
});
