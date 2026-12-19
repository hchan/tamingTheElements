import { describe, expect, it } from 'vitest';
import { validateReplay } from './validate';

type Rec = Record<string, unknown>;
const withFlags = (flags: string): Rec => ({
  header: {
    simVersion: 1,
    seed: 7,
    flags,
    setup: { chapter: 3, difficulty: 0.85, p1: [{ character: 'curomo', xp: 10 }], p2: [{ character: 'dummy', xp: 5 }] },
    tickCount: 100,
  },
  inputs: [[0, 100], [16, 60, 0, 40]],
  hashes: [1, 2],
  finalHash: 3,
});

describe('validate flags length boundary audit', () => {
  // Empty comma-separated parts are skipped by decodeFlags, so only the length gate differs.
  it('accepts exactly 200 flag characters', () => {
    const raw = withFlags(','.repeat(200));
    expect(validateReplay(raw)).toEqual({ ok: true, value: raw });
  });

  it('rejects 201 flag characters with the invalid-flags message', () => {
    expect(validateReplay(withFlags(','.repeat(201)))).toEqual({ ok: false, message: 'The replay has invalid flags.' });
  });
});
