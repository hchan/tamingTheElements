import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { measureStunLock } from '../../tools/sim/stun-lock';
import { RACES } from '../../tools/sim/run-match';

const two = RACES.slice(0, 2);
const run = (...args: string[]) => spawnSync(process.execPath, ['--import', 'tsx', 'tools/sim/stun-lock.ts', ...args], { encoding: 'utf8', timeout: 180_000 });

describe('measureStunLock', () => {
  const a = measureStunLock(1, 1, two);
  it('plays one match per ordered race pair and seed', () => {
    expect(a.matches).toBe(2);
    expect(measureStunLock(1, 1, RACES.slice(0, 3)).matches).toBe(6);
  });
  it('reports consistent counts and rounded shares', () => {
    expect(a.total).toBeGreaterThan(0);
    expect(a.stunned).toBeLessThanOrEqual(a.total);
    expect(a.lockShare).toBe(Math.round((a.stunned / a.total) * 10000) / 10000);
    expect(a.longestRunGame).toBeLessThanOrEqual(a.longestRun);
    expect(a.runP90).toBeLessThanOrEqual(a.longestRun);
    expect(a.runs).toBeGreaterThanOrEqual(0);
    expect(a.perRace).toBeUndefined();
  });
  it('is deterministic', () => {
    expect(measureStunLock(1, 1, two)).toEqual(a);
  });
  it('adds a per-race share only with perRace', () => {
    const p = measureStunLock(1, 1, two, 3, true);
    expect(Object.keys(p.perRace ?? {}).sort()).toEqual([...two].sort());
    for (const v of Object.values(p.perRace ?? {})) expect(v).toBeGreaterThanOrEqual(0);
    expect(p.lockShare).toBe(a.lockShare);
  });
  it('accepts team size 2 and a different ai level', () => {
    expect(measureStunLock(1, 2, two).matches).toBe(2);
    expect(measureStunLock(1, 1, two, 1).matches).toBe(2);
  });
});

describe('stun-lock CLI', () => {
  it('rejects an unknown roster with exit 2', () => {
    const r = run('--roster', 'nope');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown --roster nope');
  });
  it('rejects an out-of-range seeds or ai-level with exit 2', () => {
    expect(run('--seeds', '0').status).toBe(2);
    expect(run('--ai-level', '9').status).toBe(2);
  });
});
