import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe('tools/sim/stun-lock.ts --ai-level', () => {
  it('rejects an AI level outside 1..5 with exit 2', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/stun-lock.ts', '--ai-level', '6'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--ai-level');
  });

  it('rejects an unknown flag with exit 2 and no stack', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/stun-lock.ts', '--bogus'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toContain('    at ');
  });
});
