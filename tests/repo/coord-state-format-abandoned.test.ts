import { describe, expect, it } from 'vitest';
import { formatAbandoned } from '../../tools/ci/coord-state';

describe('formatAbandoned', () => {
  it('prints (none) for no rows', () => {
    expect(formatAbandoned([])).toBe('(none)');
  });
  it('shows slug, reason and the release hint for one row, with no newline', () => {
    const out = formatAbandoned([{ slug: 'alpha', reason: 'no running agent in live.md' }]);
    expect(out).toBe('alpha  no running agent in live.md  (release: pnpm pool:check --release alpha)');
    expect(out).not.toContain('\n');
  });
  it('joins two rows with a newline, each with its own hint', () => {
    const out = formatAbandoned([
      { slug: 'alpha', reason: 'r1' },
      { slug: 'beta', reason: 'r2' },
    ]);
    expect(out.split('\n')).toEqual([
      'alpha  r1  (release: pnpm pool:check --release alpha)',
      'beta  r2  (release: pnpm pool:check --release beta)',
    ]);
  });
});
