import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (...a: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/sim/low-races/h.mts', ...a], { encoding: 'utf8', timeout: 120000 });

describe('low-races h.mts args', () => {
  it.each([
    [['fiara', 'treenoc', 'abc']],
    [['fiara', 'treenoc']],
    [['fiara', 'treenoc', '1', '--flat']],
    [['fiara', 'treenoc', '1', 'levl=4']],
    [['fiara', 'treenoc', '1', 'level=x']],
    [['fiara', 'treenoc', '1', 'pA=3']],
  ])('exits 2 with usage for %j', (args) => {
    const r = run(...args);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage:');
  });

  it('accepts valid input and prints a summary', () => {
    const r = run('fiara', 'treenoc', '1', 'level=3', 'pA=0', 'flat');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('fiara vs treenoc');
  });
});
