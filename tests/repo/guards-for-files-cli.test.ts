import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (arg: string) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/guards-for-files.ts', arg], { encoding: 'utf8', timeout: 120_000 });

describe('tools/ci/guards-for-files.ts arguments', () => {
  it('--help prints usage and exits 0', () => {
    const r = run('--help');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('usage:');
  });

  it('rejects an unknown flag with exit 2 and a one-line message', () => {
    const r = run('--bogus');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toContain('invalid option');
    expect(r.stderr).not.toContain('    at ');
  });
});
