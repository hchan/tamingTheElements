import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (...args: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/dropped-test-cases.ts', ...args], { encoding: 'utf8', timeout: 120_000 });

describe('tools/ci/dropped-test-cases.ts arguments', () => {
  it('prints usage and exits 0 for --help', () => {
    const r = run('--help');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('usage:');
  });

  it('rejects an unknown flag with exit 2, a one-line message and no stack', () => {
    const r = run('--bogus');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toMatch(/^\s+at /m);
    expect(r.stderr).not.toContain('usage: git diff');
  });

  it('reports a bad ref in one line with exit 2', () => {
    const r = run('no-such-ref-xyz');
    expect(r.status).toBe(2);
    expect(r.stderr).not.toMatch(/^\s+at /m);
  });
});
