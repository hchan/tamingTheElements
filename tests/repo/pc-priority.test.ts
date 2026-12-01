import { describe, expect, it } from 'vitest';
import { isFirstRedResubmit, priorityFor, specPath } from '../../tools/ci/pc-priority';

describe('isFirstRedResubmit (gateWasRed narrowed)', () => {
  const base = { state: 'red', redSince: 1, firstRedSha: 'a', sha: 'a' };
  it('is true for the first resubmit after a red', () => {
    expect(isFirstRedResubmit(base)).toBe(true);
  });
  it('is false once main stays red on a later sha, or when not red', () => {
    expect(isFirstRedResubmit({ ...base, sha: 'b' })).toBe(false);
    expect(isFirstRedResubmit({ ...base, state: 'pending' })).toBe(false);
    expect(isFirstRedResubmit({ ...base, redSince: null, firstRedSha: null })).toBe(false);
  });
});

const red = ['tests/e2e/responsive.spec.ts', 'tests/e2e/picker-bar.spec.ts:87'];

describe('pc queue priority (retry of a red is high)', () => {
  it('strips the line suffix', () => {
    expect(specPath('tests/e2e/a.spec.ts:12')).toBe('tests/e2e/a.spec.ts');
    expect(specPath('--grep')).toBeUndefined();
  });
  it('is high only when every spec is a recorded red', () => {
    expect(priorityFor({ args: ['tests/e2e/responsive.spec.ts'], red })).toBe('high');
    expect(priorityFor({ args: ['tests/e2e/picker-bar.spec.ts:90', '--repeat-each=3'], red })).toBe('high');
    expect(priorityFor({ args: ['tests/e2e/responsive.spec.ts', 'tests/e2e/new.spec.ts'], red })).toBe('normal');
    expect(priorityFor({ args: [], red })).toBe('normal');
    expect(priorityFor({ args: ['--grep', '@smoke'], red })).toBe('normal');
  });
  it('a gate re-run after a red and the env force are high; env normal wins', () => {
    expect(priorityFor({ gateWasRed: true })).toBe('high');
    expect(priorityFor({ env: { TTE_PC_PRIORITY: 'high' } })).toBe('high');
    expect(priorityFor({ gateWasRed: true, env: { TTE_PC_PRIORITY: 'normal' } })).toBe('normal');
  });
});
