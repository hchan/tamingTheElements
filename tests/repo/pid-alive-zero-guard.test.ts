import { describe, expect, it } from 'vitest';
import { pidAlive } from '../../tools/ci/browser-slot';
import { pidIsAlive } from '../../tools/ci/lease';
import { lockDead } from '../../tools/ci/nightly-lock';

const bad = [0, -1, Number.NaN, 1.5];

describe('pid liveness rejects non-positive and non-integer pids', () => {
  it.each(bad)('browser-slot pidAlive(%s) is false', (p) => {
    expect(pidAlive(p)).toBe(false);
  });
  it.each(bad)('lease pidIsAlive(%s) is false', (p) => {
    expect(pidIsAlive(p)).toBe(false);
  });
  it('own pid is alive in both', () => {
    expect(pidAlive(process.pid)).toBe(true);
    expect(pidIsAlive(process.pid)).toBe(true);
  });
  it('lockDead is true for pid 0 even when the injected check says alive', () => {
    const now = new Date(2026, 5, 10, 12, 0, 0).getTime();
    expect(lockDead({ startedMs: now - 1000, nowMs: now, pid: 0, isAlive: () => true })).toBe(true);
    expect(lockDead({ startedMs: now - 1000, nowMs: now, pid: 0 })).toBe(true);
    expect(lockDead({ startedMs: now - 1000, nowMs: now, pid: -3, isAlive: () => true })).toBe(true);
    expect(lockDead({ startedMs: now - 1000, nowMs: now, pid: process.pid })).toBe(false);
  });
});
