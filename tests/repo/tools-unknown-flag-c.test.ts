import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe.each(['tools/sim/ability-usage.ts', 'tools/assets/hero-floor-contrast.ts'])('%s unknown flag', (tool) => {
  it('exits 2, names the flag, no ERR_PARSE_ARGS', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', tool, '--bogus'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toContain('ERR_PARSE_ARGS');
  });
});
