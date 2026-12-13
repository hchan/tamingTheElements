import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { parseExitCode } from '../../tools/ci/builder-result';
import { describe, expect, it } from 'vitest';

describe('builder:result usage hint', () => {
  const run = (...args: string[]) => spawnSync(resolve('node_modules/.bin/tsx'), ['tools/ci/builder-result.ts', ...args], { encoding: 'utf8', timeout: 120_000 });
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
  it('--exit is digits-only, 0..255', () => {
    for (const bad of ['', '1e0', '0x0', ' 3', '-1', '256', undefined]) expect(parseExitCode(bad), String(bad)).toBeNaN();
    expect(parseExitCode('0')).toBe(0);
    expect(parseExitCode('3')).toBe(3);
    expect(parseExitCode('255')).toBe(255);
  });
  it('CLI refuses an empty or exponent --exit with the usage message', () => {
    for (const bad of ['', '1e0', '0x0']) {
      const r = run('--gate', 'gate:fast', '--exit', bad);
      expect(r.status, bad).toBe(2);
      expect(r.stderr).toContain('--exit <n>');
    }
  });
});
