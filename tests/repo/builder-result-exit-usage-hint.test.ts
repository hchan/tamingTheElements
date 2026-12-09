import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('builder:result usage hint', () => {
  const run = (...args: string[]) => spawnSync(resolve('node_modules/.bin/tsx'), ['tools/ci/builder-result.ts', ...args], { encoding: 'utf8' });
  it('a missing --exit names the flag and shows an example, exit 2', () => {
    const r = run('--gate', 'gate:fast');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--exit');
    expect(r.stderr).toContain('builder:result --gate gate:fast --exit 3');
  });
  it('a missing --gate does not blame --exit', () => {
    const r = run('--exit', '0');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('missing or invalid --gate');
    expect(r.stderr).not.toContain('invalid --gate (a label, or --reason for skipped) and');
  });
});
