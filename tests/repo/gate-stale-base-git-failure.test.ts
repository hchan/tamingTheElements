import { describe, expect, it } from 'vitest';
import { ALLOW_STALE_ENV, gitFailureVerdict } from '../../tools/ci/gate-stale-base';

describe('gitFailureVerdict', () => {
  it('refuses when not allowed, naming the error and the opt-out env', () => {
    const v = gitFailureVerdict('bad revision main', false);
    expect(v.refuse).toBe(true);
    expect(v.message).toContain('bad revision main');
    expect(v.message).toContain(ALLOW_STALE_ENV);
    expect(v.message?.startsWith('WARNING')).toBe(false);
  });

  it('warns but does not refuse when allowed', () => {
    const v = gitFailureVerdict('bad revision main', true);
    expect(v.refuse).toBe(false);
    expect(v.message?.startsWith('WARNING')).toBe(true);
    expect(v.message).toContain('bad revision main');
    expect(v.message).toContain(ALLOW_STALE_ENV);
  });

  it('defaults the gate label to gate:fast and honours a custom one', () => {
    expect(gitFailureVerdict('e', false).message).toContain('gate:fast:');
    expect(gitFailureVerdict('e', true).message).toContain('gate:fast:');
    for (const allow of [false, true]) {
      const m = gitFailureVerdict('e', allow, 'gate:commit').message;
      expect(m).toContain('gate:commit:');
      expect(m).not.toContain('gate:fast');
    }
  });
});
