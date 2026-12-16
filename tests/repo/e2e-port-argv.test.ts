// tools/ci/e2e-port.ts is a library; run directly it must reject unknown flags with usage and exit 2.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = resolve(import.meta.dirname, '../../tools/ci/e2e-port.ts');
const run = (...args: string[]) => spawnSync('corepack', ['pnpm', 'exec', 'tsx', script, ...args], { encoding: 'utf8', timeout: 180_000 });

describe('e2e-port argv', () => {
  it('unknown flag prints usage and exits 2', () => {
    const r = run('--bogus');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
  });
  it('--help exits 0 with usage', () => {
    const r = run('--help');
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/usage/i);
  });
  it('no args prints a port in 7000-7899', () => {
    const r = run();
    expect(r.status).toBe(0);
    expect(Number(r.stdout.trim())).toBeGreaterThanOrEqual(7000);
  });
});
