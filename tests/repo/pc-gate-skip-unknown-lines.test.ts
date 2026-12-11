import { describe, expect, it } from 'vitest';
import { LOAD_SKIP, loadSkipLine, missedUnknownLine, unreadableLine, type StoredStatus } from '../../tools/ci/pc-gate';

describe('pc-gate line builders', () => {
  it('loadSkipLine shows load1 to one decimal and the threshold', () => {
    expect(LOAD_SKIP).toBe(28);
    expect(loadSkipLine(28)).toContain('load1 28.0 >= 28');
    expect(loadSkipLine(30.25)).toContain('load1 30.3 >=');
  });

  it('missedUnknownLine starts with the ISO time and shortens the sha', () => {
    const now = new Date('2026-12-08T10:20:30.000Z');
    const line = missedUnknownLine(now, 'boom', 'abcdef1234');
    expect(line.startsWith('2026-12-08T10:20:30.000Z ')).toBe(true);
    expect(line).toContain('MISSED UNKNOWN (git log of main failed: boom), main=abcdef1');
    expect(line.endsWith('main=abcdef1')).toBe(true);
    expect(missedUnknownLine(now, 'boom', null).endsWith('main=?')).toBe(true);
  });

  it('unreadableLine names the problem, and is null when status is readable', () => {
    const line = unreadableLine({ unreadable: 'parse error' } as StoredStatus);
    expect(line).toContain('UNREADABLE');
    expect(line).toContain('parse error');
    expect(unreadableLine({} as StoredStatus)).toBeNull();
    expect(unreadableLine({ unreadable: '' } as StoredStatus)).toBeNull();
  });
});
