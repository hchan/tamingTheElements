import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe('worktree-prune CLI bad argument', () => {
  it('prints a short error and exits 2 without a stack', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/dev/worktree-prune.ts', '--bogus'], { encoding: 'utf8', timeout: 120_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('Unknown argument');
    expect(r.stderr).not.toContain('    at ');
  });
});
