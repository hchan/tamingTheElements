import { describe, expect, it } from 'vitest';
import { parseBehind, staleBaseLine } from '../../tools/ci/check-builder';

describe('check:builder stale base', () => {
  it('refuses with one line naming git merge main when behind main', () => {
    const line = staleBaseLine(3);
    expect(line).toContain('git merge main');
    expect(line).not.toContain('\n');
  });
  it('passes when level with main or when the opt-out is set', () => {
    expect(staleBaseLine(0)).toBeUndefined();
    expect(staleBaseLine(3, true)).toBeUndefined();
  });
  it('refuses with one line when the behind count could not be measured', () => {
    const line = staleBaseLine(undefined);
    expect(line).toContain('could not measure');
    expect(line).toContain('TTE_GATE_ALLOW_STALE=1');
    expect(line).not.toContain('\n');
    expect(staleBaseLine(undefined, true)).toBeUndefined();
  });
  it('parseBehind gives undefined for empty or non-numeric git output', () => {
    expect(parseBehind('4\n')).toBe(4);
    expect(parseBehind('0\n')).toBe(0);
    expect(parseBehind('')).toBeUndefined();
    expect(parseBehind('fatal: bad revision')).toBeUndefined();
  });
});
