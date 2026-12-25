import { describe, expect, it } from 'vitest';
import { friendlyMessage, restingSec } from './failure-text';
import { DEFAULT_RESTING_SEC } from './online-types';

describe('restingSec', () => {
  it('uses the server value when positive, else the default', () => {
    expect(restingSec({ retryAfterSec: 90 })).toBe(90);
    expect(restingSec({ retryAfterSec: 0 })).toBe(DEFAULT_RESTING_SEC);
  });
});

describe('friendlyMessage', () => {
  it('words resting as minutes under an hour (min 1) and hours from an hour', () => {
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 600 })).toContain('about 10 min');
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 5 })).toContain('about 1 min');
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 7200 })).toContain('about 2 h');
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 0 })).toBe(friendlyMessage({ kind: 'resting', retryAfterSec: DEFAULT_RESTING_SEC }));
  });
  it('switches resting text from minutes to hours exactly at 3600 s', () => {
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 3599 })).toContain('about 60 min');
    expect(friendlyMessage({ kind: 'resting', retryAfterSec: 3600 })).toContain('about 1 h.');
  });
  it('maps server codes, 429 and bare 403 distinctly', () => {
    const m = (status: number, code: number): string => friendlyMessage({ kind: 'server', status, code } as never);
    expect(m(404, 6)).toContain('room code was not found');
    expect(m(409, 7)).toContain('two players');
    expect(m(429, 6)).toContain('Too many tries from your connection');
    expect(m(403, 0)).toContain('does not accept this page');
    expect(m(403, 4)).toContain('sign-in expired');
    expect(m(500, 99)).toContain('had a problem');
  });
  it('gives each non-server kind a different non-empty message', () => {
    const kinds = ['not-configured', 'network', 'closed', 'unstable-link', 'match-lost', 'update-needed', 'bad-response'] as const;
    const set = new Set(kinds.map((kind) => friendlyMessage({ kind })));
    expect(set.size).toBe(kinds.length);
  });
});
