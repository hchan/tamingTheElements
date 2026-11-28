import { describe, expect, it } from 'vitest';
import { decideNudge, nudgeLine, parseCounts } from '../../tools/ci/push-nudge';

describe('push nudge', () => {
  it('parses git rev-list --left-right --count output (ahead, behind)', () => {
    expect(parseCounts('3\t0\n')).toEqual({ ahead: 3, behind: 0 });
    expect(parseCounts('0 2')).toEqual({ ahead: 0, behind: 2 });
  });

  it('rejects unexpected rev-list output', () => {
    expect(() => parseCounts('fatal: bad revision')).toThrow(/unexpected rev-list output/);
  });

  it('nudges only when local main is ahead and origin/main is not ahead', () => {
    expect(decideNudge({ ahead: 1, behind: 0 })).toBe('nudge');
    expect(decideNudge({ ahead: 12, behind: 0 })).toBe('nudge');
  });

  it('stays silent when main equals origin/main or origin is only ahead', () => {
    expect(decideNudge({ ahead: 0, behind: 0 })).toBe('silent');
    expect(decideNudge({ ahead: 0, behind: 4 })).toBe('silent');
  });

  it('flags diverged history without nudging to push', () => {
    expect(decideNudge({ ahead: 2, behind: 1 })).toBe('diverged');
  });

  it('prints a single line with the right plural and the push skill name', () => {
    expect(nudgeLine({ ahead: 1, behind: 0 })).toBe(
      'main not pushed: 1 local commit ahead of origin/main. Type /push-to-main-and-deploy-if-green to ship.',
    );
    expect(nudgeLine({ ahead: 5, behind: 0 })).toContain('5 local commits ahead');
    expect(nudgeLine({ ahead: 5, behind: 0 }).split('\n')).toHaveLength(1);
  });
});
