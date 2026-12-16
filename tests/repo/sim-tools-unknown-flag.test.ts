import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe.each(['tools/sim/round-pacing.ts', 'tools/sim/super-timing.ts'])('%s unknown flag', (tool) => {
  it('exits 2 with a one-line message naming the flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', tool, '--bogus'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toContain('ERR_PARSE_ARGS');
  });
});
