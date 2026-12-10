import { afterEach, describe, expect, it, vi } from 'vitest';
import { main as e2eRuns } from '../../tools/ci/e2e-runs';
import { intFlagValue } from '../../tools/ci/flag-arg';
import { main as pcGreens } from '../../tools/ci/pc-greens';

describe('intFlagValue', () => {
  it('accepts plain digits', () => {
    expect(intFlagValue(['--n', '12'], '--n')).toBe(12);
    expect(intFlagValue(['--n=7'], '--n')).toBe(7);
  });
  it.each(['1e1', '0x10', ' 5', '', '-3', '1.5'])('rejects %j', (v) => {
    expect(intFlagValue(['--n', v], '--n')).toBeNaN();
  });
  it('is NaN when missing', () => {
    expect(intFlagValue([], '--n')).toBeNaN();
    expect(intFlagValue(['--n'], '--n')).toBeNaN();
  });
});

describe('--n digits only in the table scripts', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const io = { git: (): string | null => null, readFile: (): string => '' };
  it.each([['e2e-runs', (a: string[]) => e2eRuns(a, '/fx', io)], ['pc-greens', (a: string[]) => pcGreens(a, '/fx')]] as const)('%s exits 2 with usage for --n 1e1/0x10/" 5"', (name, run) => {
    for (const bad of ['1e1', '0x10', ' 5']) {
      const err: string[] = [];
      vi.spyOn(process.stderr, 'write').mockImplementation((s) => { err.push(String(s)); return true; });
      expect(run(['--n', bad])).toBe(2);
      expect(err.join('')).toContain(`usage: ${name}.ts`);
      vi.restoreAllMocks();
    }
  });
});
