import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { KnownRedEntry } from '../../tools/ci/known-red';
import {
  acquireRedmain, decide, type Culprit, type DecideInput, isKnownFailure, neverRevert, redmainEnabled, revertArgvs, revertSubject,
} from '../../tools/ci/redmain-state';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const DAY = new Date(2026, 10, 27, 12, 0);
const NIGHT = new Date(2026, 10, 27, 23, 0);
const culprit = (o: Partial<Culprit> = {}): Culprit => ({
  sha: 'abc', subject: 'Merge thing (WP1)', paths: ['src/game/a.ts'], isRevert: false, fromAutomation: false,
  singleMerge: true, interacting: false, revertApplies: true, ...o,
});
const input = (o: Partial<DecideInput> = {}): DecideInput => ({
  status: { state: 'red', failed: ['tests/e2e/a.spec.ts'], lastGreenSha: 'g1' }, known: [], now: DAY,
  redmainLockHeld: false, nightlyLockHeld: false, rounds: 0, fixerFailedRounds: 0, noProgress: false, blocking: false, ...o,
});
const act = (o: Partial<DecideInput>): string => decide(input(o)).action;

describe('redmain decide()', () => {
  it('known red -> none', () => {
    const known: KnownRedEntry[] = [{ file: 'tests/e2e/a.spec.ts', titleIncludes: 'x', status: 'open' }];
    expect(act({ known })).toBe('none');
  });
  it('unit known red matches by path only', () => {
    const known: KnownRedEntry[] = [{ file: 'tests/unit/a.test.ts', kind: 'unit', titleIncludes: 'x' }];
    expect(isKnownFailure(known, 'tests/unit/a.test.ts')).toBe(true);
    expect(isKnownFailure(known, 'tests/e2e/a.test.ts')).toBe(false);
  });
  it('not-run, pending and pass -> none', () => {
    for (const state of ['not-run', 'pending', 'pass'] as const) expect(act({ status: { state, failed: ['f'], lastGreenSha: 'g' } })).toBe('none');
  });
  it('night, nightly lock, redmain lock -> none', () => {
    expect(act({ now: NIGHT })).toBe('none');
    expect(act({ nightlyLockHeld: true })).toBe('none');
    expect(act({ redmainLockHeld: true })).toBe('none');
  });
  it('no culprit yet -> bisect; no last green -> needs-human', () => {
    expect(act({})).toBe('bisect');
    expect(act({ status: { state: 'red', failed: ['f'], lastGreenSha: null } })).toBe('needs-human');
  });
  it('NEVER_REVERT paths -> needs-human', () => {
    for (const p of ['src/core/sim.ts', 'tests/fixtures/replays/g.json', 'tests/fixtures/balance/baseline.json', 'package.json', 'tools/ci/gate.ts']) {
      expect(act({ culprit: culprit({ paths: [p] }), blocking: true }), p).toBe('needs-human');
      expect(neverRevert([p])).not.toBeNull();
    }
    expect(neverRevert(['src/game/a.ts'])).toBeNull();
  });
  it('revert-of-revert and automation merges are refused', () => {
    expect(act({ culprit: culprit({ isRevert: true }), blocking: true })).toBe('needs-human');
    expect(act({ culprit: culprit({ fromAutomation: true }), blocking: true })).toBe('needs-human');
  });
  it('round cap -> needs-human', () => {
    expect(act({ rounds: 3, culprit: culprit() })).toBe('needs-human');
  });
  it('revert only for a clean, single, non-interacting WP merge that is blocking or the fixer failed', () => {
    expect(act({ culprit: culprit(), blocking: true })).toBe('revert');
    expect(act({ culprit: culprit(), fixerFailedRounds: 2 })).toBe('revert');
    expect(act({ culprit: culprit(), noProgress: true })).toBe('revert');
    expect(act({ culprit: culprit() })).toBe('fix');
    expect(act({ culprit: culprit({ interacting: true }), blocking: true })).toBe('fix');
    expect(act({ culprit: culprit({ revertApplies: false }), blocking: true })).toBe('fix');
    expect(act({ culprit: culprit({ singleMerge: false }), blocking: true })).toBe('fix');
  });
});

describe('redmain helpers', () => {
  it('revert subject and argv', () => {
    expect(revertSubject('Merge gate cache (C3)')).toBe('Revert gate cache (C3, red-main)');
    expect(revertSubject('Merge thing')).toBe('Revert thing (red-main)');
    expect(revertArgvs('abc', 's')).toEqual([['revert', '-m', '1', '--no-commit', 'abc'], ['commit', '-m', 's']]);
  });
  it('is off without the opt-in file, and the lock is exclusive', () => {
    const d = mkdtempSync(join(scratchRoot(), 'redmain-'));
    try {
      expect(redmainEnabled(d)).toBe(false);
      const rel = acquireRedmain(d, 'test');
      expect(rel).not.toBeNull();
      expect(acquireRedmain(d, 'test2')).toBeNull();
      rel?.();
      expect(acquireRedmain(d, 'test3')).not.toBeNull();
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});
