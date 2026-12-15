import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PrecheckStatus } from '../../tools/ci/nightly-precheck';
import { precheckPath } from '../../tools/ci/nightly-precheck';
import { deadlineStartMs, nightStartMs, precheckCorrupt, precheckIsTonight } from '../../tools/ci/push-slot';

// Local-time constructors keep every assertion independent of the machine's TZ.
const at = (d: number, h: number, m = 0): number => new Date(2026, 11, d, h, m, 0, 0).getTime();

describe('nightStartMs', () => {
  it('is the same day 22:00 at or after 22:00', () => {
    expect(nightStartMs(at(11, 22))).toBe(at(11, 22));
    expect(nightStartMs(at(11, 23, 59))).toBe(at(11, 22));
  });
  it('is the previous day 22:00 before 22:00', () => {
    expect(nightStartMs(at(11, 21, 59))).toBe(at(10, 22));
    expect(nightStartMs(at(11, 0))).toBe(at(10, 22));
    expect(nightStartMs(at(11, 5))).toBe(at(10, 22));
  });
  it('crosses a month boundary', () => {
    expect(nightStartMs(new Date(2026, 11, 1, 3).getTime())).toBe(new Date(2026, 10, 30, 22).getTime());
  });
});

describe('deadlineStartMs', () => {
  it('is now before 22:00', () => {
    expect(deadlineStartMs(at(11, 21, 59))).toBe(at(11, 21, 59));
    expect(deadlineStartMs(at(11, 3))).toBe(at(11, 3));
  });
  it('is the next local midnight from 22:00 on', () => {
    expect(deadlineStartMs(at(11, 22))).toBe(at(12, 0));
    expect(deadlineStartMs(at(11, 23, 5))).toBe(at(12, 0));
  });
});

describe('precheckIsTonight', () => {
  const row = (ms: number): PrecheckStatus => ({ schema: 1, sha: 'a'.repeat(40), pass: true, finishedAt: new Date(ms).toISOString() });
  it('is false for undefined', () => {
    expect(precheckIsTonight(undefined, at(11, 23))).toBe(false);
  });
  it('is true from the 22:00 start on, false before it', () => {
    expect(precheckIsTonight(row(at(11, 22)), at(11, 23))).toBe(true);
    expect(precheckIsTonight(row(at(11, 22) - 1), at(11, 23))).toBe(false);
  });
  it('after midnight the night still began the day before', () => {
    expect(precheckIsTonight(row(at(10, 23)), at(11, 2))).toBe(true);
    expect(precheckIsTonight(row(at(10, 21)), at(11, 2))).toBe(false);
  });
});

describe('precheckCorrupt', () => {
  let dir = '';
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'push-slot-time-'));
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  it('is undefined for a missing file', () => {
    expect(precheckCorrupt(dir)).toBeUndefined();
  });
  it('is undefined for a valid schema 1 file', () => {
    writeFileSync(precheckPath(dir), JSON.stringify({ schema: 1, sha: 'a', pass: true, finishedAt: '2026-12-11T21:00:00Z' }));
    expect(precheckCorrupt(dir)).toBeUndefined();
  });
  it('names invalid JSON', () => {
    writeFileSync(precheckPath(dir), '{torn');
    expect(precheckCorrupt(dir)).toMatch(/^precheck file unusable: invalid JSON/);
  });
  it('names a wrong schema', () => {
    writeFileSync(precheckPath(dir), JSON.stringify({ schema: 2 }));
    expect(precheckCorrupt(dir)).toContain('not a schema 1 precheck status');
  });
});
