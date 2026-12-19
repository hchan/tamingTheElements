// Pins the per-run resubmit marker: the one-resubmit cap per lost run depends on it.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bumpResubmitCount, readResubmitCount, RESUBMIT_MARKER } from '../../tools/ci/nightly-resubmit';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const run = (startedAt: string): NightlyStatus => ({ startedAt }) as NightlyStatus;
const A = run('2026-12-01T01:00:00.000Z');
const B = run('2026-12-02T01:00:00.000Z');

let dir: string;
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-resubmit-count-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('resubmit count marker', () => {
  it('reads 0 when no marker exists or there is no status', () => {
    expect(readResubmitCount(dir, A)).toBe(0);
    expect(readResubmitCount(join(dir, 'absent'), A)).toBe(0);
    bumpResubmitCount(dir, A);
    expect(readResubmitCount(dir, undefined)).toBe(0);
  });

  it('counts two bumps for the same startedAt', () => {
    bumpResubmitCount(dir, A);
    expect(readResubmitCount(dir, A)).toBe(1);
    bumpResubmitCount(dir, A);
    expect(readResubmitCount(dir, A)).toBe(2);
  });

  it('resets for a new startedAt', () => {
    bumpResubmitCount(dir, A);
    bumpResubmitCount(dir, A);
    expect(readResubmitCount(dir, B)).toBe(0);
    bumpResubmitCount(dir, B);
    expect(readResubmitCount(dir, B)).toBe(1);
    expect(readResubmitCount(dir, A)).toBe(0);
  });

  it('creates a missing directory', () => {
    const nested = join(dir, 'a', 'b');
    bumpResubmitCount(nested, A);
    expect(existsSync(join(nested, RESUBMIT_MARKER))).toBe(true);
    expect(readResubmitCount(nested, A)).toBe(1);
  });
});
