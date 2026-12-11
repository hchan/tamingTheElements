import { describe, expect, it } from 'vitest';
import { gateRedLine, type GateRedItem } from '../../tools/ci/nightly-fix-gate-reds';

const SHA = 'abcdef0123456789abcdef0123456789abcdef01';
const FROM = '1234567890abcdef1234567890abcdef12345678';
const item = (o: Partial<GateRedItem> = {}): GateRedItem => ({
  runId: 'r1', sha: SHA, failing: ['a.test.ts:1'], suspect: { from: FROM, to: SHA, count: 3 }, logPath: null, takenAt: 't', ...o,
});

describe('gateRedLine', () => {
  it('cuts the sha and both suspect shas to 7 characters', () => {
    expect(gateRedLine(item())).toBe('gate red r1 at abcdef0 (suspect 1234567..abcdef0, 3 commit(s)): a.test.ts:1');
  });
  it('shows ? when suspect.from is missing', () => {
    expect(gateRedLine(item({ suspect: { from: null, to: SHA, count: 1 } }))).toContain('(suspect ?..abcdef0, 1 commit(s))');
  });
  it('says no failing list for an empty failing list', () => {
    expect(gateRedLine(item({ failing: [] }))).toMatch(/: no failing list$/);
  });
  it('joins several failing entries with a comma and a space', () => {
    expect(gateRedLine(item({ failing: ['a:1', 'b:2'] }))).toContain('): a:1, b:2');
  });
  it('appends the log suffix only when logPath is set', () => {
    expect(gateRedLine(item())).not.toContain('; log');
    expect(gateRedLine(item({ logPath: '/x/y.log' }))).toMatch(/a\.test\.ts:1; log \/x\/y\.log$/);
  });
  it('keeps short shas as they are', () => {
    expect(gateRedLine(item({ sha: 'abc', suspect: { from: 'de', to: 'f', count: 0 } }))).toBe('gate red r1 at abc (suspect de..f, 0 commit(s)): a.test.ts:1');
  });
});
