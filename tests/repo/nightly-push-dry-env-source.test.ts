/** envForSource scopes the push-source env flags per dry-run source; pickLine formats one pick. */
import { describe, expect, it } from 'vitest';
import { envForSource, pickLine } from '../../tools/ci/nightly-push-dry';
import type { PushStatus } from '../../tools/ci/nightly-push';

const LEG = 'TTE_PUSH_READ_LEGACY';
const LED = 'TTE_PUSH_READ_LEDGER';
const base = (): Record<string, string | undefined> => ({ [LEG]: 'x', [LED]: 'y', KEEP: 'k', OTHER: 'o' });

describe('envForSource', () => {
  it('returns the same env for undefined', () => {
    const e = base();
    expect(envForSource(e, undefined)).toBe(e);
  });
  it('legacy sets only its flag and removes the ledger one', () => {
    expect(envForSource(base(), 'legacy')).toEqual({ [LEG]: '1', KEEP: 'k', OTHER: 'o' });
  });
  it('ledger sets only its flag and removes the legacy one', () => {
    expect(envForSource(base(), 'ledger')).toEqual({ [LED]: '1', KEEP: 'k', OTHER: 'o' });
  });
  it('compare removes both flags', () => {
    const r = envForSource(base(), 'compare');
    expect(r).toEqual({ KEEP: 'k', OTHER: 'o' });
    expect(LEG in r).toBe(false);
    expect(LED in r).toBe(false);
  });
  it('never mutates the input env', () => {
    for (const s of ['legacy', 'ledger', 'compare'] as const) {
      const e = base();
      envForSource(e, s);
      expect(e).toEqual(base());
    }
  });
});

describe('pickLine', () => {
  const st = (o: Partial<PushStatus>): PushStatus => ({ schema: 1, verdict: 'green', sha: 'a1b2c3d4e5f6', pushed: true, blockers: [], finishedAt: '2026-12-09T02:00:00.000Z', ...o });
  it('is the none form without a status', () => {
    expect(pickLine('legacy', undefined)).toBe('DRY RUN source legacy: none - pushed no');
  });
  it('uses sha cut to 7 and pushed yes', () => {
    expect(pickLine('compare', st({}))).toBe('DRY RUN source compare: green a1b2c3d pushed yes');
  });
  it('prefers pushedSha over sha', () => {
    expect(pickLine('legacy', st({ pushedSha: '9999999abcdef', pushed: false, verdict: 'known-red' }))).toBe('DRY RUN source legacy: known-red 9999999 pushed no');
  });
});
