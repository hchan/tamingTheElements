import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe.each(['tools/sim/range-probe.ts', 'tools/sim/hard-target-avoidance.ts', 'tools/sim/stalemate-probe.ts'])('%s unknown flag', (tool) => {
  it('exits 2 with a one-line message naming the flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', tool, '--bogus'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toContain('ERR_PARSE_ARGS');
  });
});

describe('tools/sim/stalemate-probe.ts --help', () => {
  it('prints usage and exits 0', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/stalemate-probe.ts', '--help'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('Usage:');
  });
});
