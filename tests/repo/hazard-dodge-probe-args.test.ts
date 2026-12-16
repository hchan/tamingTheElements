import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { parseSeeds } from '../../tools/sim/hazard-dodge-probe';

describe('hazard-dodge-probe --seeds', () => {
  it('defaults to 32 when absent', () => {
    expect(parseSeeds(undefined)).toBe(32);
  });
  it('accepts a digit-only integer >= 1', () => {
    expect(parseSeeds('8')).toBe(8);
    expect(parseSeeds('32')).toBe(32);
  });
  it.each(['abc', '', '0', '-1', '1e2', '0x2', '1.5', ' 3'])('rejects %j with a usage error naming --seeds', (v) => {
    expect(() => parseSeeds(v)).toThrow(/--seeds/);
  });
});

describe('hazard-dodge-probe unknown flag', () => {
  it('prints Usage and exits 2 on --bogus', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/hazard-dodge-probe.ts', '--bogus'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Usage:');
  });
});
