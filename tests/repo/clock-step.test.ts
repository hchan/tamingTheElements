import { describe, expect, it } from 'vitest';
import { clockStepLine, clockStepLines } from '../../tools/ci/clock-step';
import { analyzeFailure, failureLines } from '../../tools/ci/pc-gate-logic';

describe('clockStepLine', () => {
  it('reports a step back', () => {
    expect(clockStepLine(10_000 - 7_000, 10_000, 'unit')).toBe('clock stepped back 7 s during unit');
  });
  it('reports a step forward', () => {
    expect(clockStepLine(15_000, 10_000, 'lint')).toBe('clock stepped forward 5 s during lint');
  });
  it('reports nothing within 2 s', () => {
    expect(clockStepLine(10_000, 10_000, 'unit')).toBeNull();
    expect(clockStepLine(11_900, 10_000, 'unit')).toBeNull();
    expect(clockStepLine(8_100, 10_000, 'unit')).toBeNull();
  });
});

describe('pc:gate status pass-through', () => {
  const log = '[gate] lint ok\ngate:commit: clock stepped back 7 s during test\nmore\ngate:commit: clock stepped back 7 s during test\n';
  it('parses unique lines from a job log', () => {
    expect(clockStepLines(log)).toEqual(['clock stepped back 7 s during test']);
    expect(clockStepLines('nothing')).toEqual([]);
  });
  it('shows them in the failure lines', () => {
    const info = analyzeFailure(log, 1, 'test', null, (s) => s);
    expect(failureLines(info)).toContain('  clock stepped back 7 s during test');
    expect(failureLines(analyzeFailure('plain', 1, 'test', null, (s) => s)).some((l) => l.includes('clock stepped'))).toBe(false);
  });
});
