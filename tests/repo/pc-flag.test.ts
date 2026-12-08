import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkPcDown, type DownDeps } from '../../tools/ci/gate-pc-down';
import { FLAG_TTL_SEC, flagFileFor, flagVerdict, writeFlag } from '../../tools/ci/pc-flag';

const dirs: string[] = [];
const fileIn = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'pc-flag-'));
  dirs.push(d);
  return join(d, 'tte-pc-reachable.json');
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const NOW = 1_000_000_000;

describe('pc-flag', () => {
  it('a fresh unreachable flag gives exit 94 and "PC down (probe <age>"', () => {
    const f = fileIn();
    writeFlag(f, { reachable: false, at: NOW - 5_000 });
    const v = flagVerdict(f, NOW);
    expect(v?.code).toBe(94);
    expect(v?.line).toMatch(/^PC down \(probe 5 s ago\)/);
  });
  it('a down flag expires with the probe down cache (15 s)', () => {
    const f = fileIn();
    writeFlag(f, { reachable: false, at: NOW - 20_000 });
    expect(flagVerdict(f, NOW)).toBeUndefined();
    writeFlag(f, { reachable: false, at: NOW - 5_000 });
    expect(flagVerdict(f, NOW)?.code).toBe(94);
  });
  it('a stale unreachable flag is ignored', () => {
    const f = fileIn();
    writeFlag(f, { reachable: false, at: NOW - (FLAG_TTL_SEC + 1) * 1000 });
    expect(flagVerdict(f, NOW)).toBeUndefined();
  });
  it('a missing file, a reachable flag, a future stamp and another alias are ignored', () => {
    const f = fileIn();
    expect(flagVerdict(f, NOW)).toBeUndefined();
    writeFlag(f, { reachable: true, at: NOW });
    expect(flagVerdict(f, NOW)).toBeUndefined();
    writeFlag(f, { reachable: false, at: NOW + 60_000 });
    expect(flagVerdict(f, NOW)).toBeUndefined();
    writeFlag(f, { reachable: false, at: NOW, key: 'aaa' });
    expect(flagVerdict(f, NOW, 'bbb')).toBeUndefined();
    expect(flagVerdict(f, NOW, 'aaa')?.code).toBe(94);
  });
  it('the file holds only reachable, at and key', () => {
    const f = fileIn();
    writeFlag(f, { reachable: false, at: NOW, key: 'abc123' });
    expect(Object.keys(JSON.parse(readFileSync(f, 'utf8')) as object).sort()).toEqual(['at', 'key', 'reachable']);
    expect(flagFileFor('/x/y/tte-pc-probe.json')).toBe('/x/y/tte-pc-reachable.json');
  });
  it('gate:fast check stops on the flag without probing, and carries on without it', async () => {
    let probed = 0;
    const base = { cached: () => undefined, fresh: () => { probed++; return Promise.reject(new Error('x')); } };
    const stop: DownDeps = { ...base, flag: () => ({ code: 94, line: 'PC down (probe 1 min ago)' }) };
    expect((await checkPcDown(stop))?.code).toBe(94);
    expect(probed).toBe(0);
    expect(await checkPcDown({ ...base, flag: () => undefined })).toBeUndefined();
    expect(await checkPcDown(base)).toBeUndefined();
  });
});
