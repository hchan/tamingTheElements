import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EMERGENCY_FLOOR_GB, EXIT_DISK_LOW, FAKE_FREE_ENV, LAUNCH_FLOOR_GB, diskVerdict, freeGb, parseDfGb, parseWant } from '../../tools/ci/pool-disk';

describe('pool disk floor', () => {
  it('parseWant: 1 when absent, N for a positive integer, else undefined', () => {
    expect(parseWant(undefined)).toBe(1);
    expect(parseWant('3')).toBe(3);
    for (const bad of ['-3', '2.5', 'abc', '0', '', '--x']) expect(parseWant(bad)).toBeUndefined();
  });
  it('launches all above the floor, at most one below', () => {
    expect(diskVerdict(LAUNCH_FLOOR_GB, 5)).toMatchObject({ low: false, maxLaunch: 5 });
    expect(diskVerdict(LAUNCH_FLOOR_GB - 0.1, 5)).toMatchObject({ low: true, maxLaunch: 1 });
    expect(diskVerdict(3, 0).maxLaunch).toBe(0);
    expect(diskVerdict(12.34, 4).line).toContain('12.3 GB free');
  });
  it('flags an emergency only under the emergency floor, which is below the launch floor', () => {
    expect(EMERGENCY_FLOOR_GB).toBeLessThan(LAUNCH_FLOOR_GB);
    expect(diskVerdict(EMERGENCY_FLOOR_GB - 0.1, 5).emergency).toBe(true);
    expect(diskVerdict(EMERGENCY_FLOOR_GB, 5).emergency).toBe(false);
  });
  it('parses df output and honours the injected value', () => {
    expect(parseDfGb('Filesystem 1024-blocks Used Available Capacity Mounted\nx 9 1 2097152 1% /\n')).toBe(2);
    expect(parseDfGb('junk')).toBeUndefined();
    expect(freeGb('/', { [FAKE_FREE_ENV]: '7.5' })).toBe(7.5);
  });
  it('ignores a non-finite override and reads the real disk instead of reporting "ok: NaN"', () => {
    const v = freeGb('/', { [FAKE_FREE_ENV]: 'abc' });
    expect(Number.isFinite(v)).toBe(true);
    expect(diskVerdict(v, 3).line).not.toContain('NaN');
  });
  it('pool:check --disk exits 15 when low and 0 when ok, independent of the host disk', () => {
    mkdirSync('.scratch/pool-disk', { recursive: true });
    writeFileSync('.scratch/pool-disk/.keep', '');
    const run = (gb: string): number => {
      try {
        execFileSync('npx', ['tsx', 'tools/ci/pool-check.ts', '--disk', '--want', '3'], { env: { ...process.env, [FAKE_FREE_ENV]: gb }, stdio: 'pipe', timeout: 120_000 });
        return 0;
      } catch (e) { return (e as { status: number }).status; }
    };
    expect(run('5')).toBe(EXIT_DISK_LOW);
    expect(run('500')).toBe(0);
  });
});
