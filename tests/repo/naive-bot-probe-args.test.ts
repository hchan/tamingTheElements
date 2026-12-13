import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (...args: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/naive-bot-probe.mts', ...args], { encoding: 'utf8', timeout: 120000 });

describe('naive-bot-probe race args', () => {
  it.each([[['--bogus']], [['nosuchrace']], [['fiara', 'nosuchrace']]])('rejects %j with usage, exit 2, no ids.ts stack', (args) => {
    const r = run(...args);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain(args[args.length - 1] as string);
    expect(r.stderr).toMatch(/usage/i);
    expect(r.stderr).not.toContain('ids.ts');
  });
  it('--help prints usage and exits 0', () => {
    const r = run('--help');
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/usage/i);
  });
});
