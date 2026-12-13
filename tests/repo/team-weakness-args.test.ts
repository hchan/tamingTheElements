import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (script: string, ...a: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', `tools/sim/team-weakness/${script}.mts`, ...a], { encoding: 'utf8' });

describe.each(['timeline', 'trace'])('team-weakness %s args', (script) => {
  it.each([[[]], [['fiara']], [['fiara', 'treenoc']]])('exits 2 with usage on missing args %j', (a) => {
    const r = run(script, ...a);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage:');
  }, 60000);
  it('exits 2 on a non-numeric seed', () => {
    const r = run(script, 'fiara', 'treenoc', 'x');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('seed');
  }, 60000);
  it('exits 2 on an unknown character', () => {
    const r = run(script, 'nobody', 'treenoc', '1');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('unknown character');
  }, 60000);
  it('a good run still succeeds', () => {
    const r = run(script, 'fiara', 'treenoc', '1');
    expect(r.status).toBe(0);
    expect(r.stdout.length).toBeGreaterThan(0);
  }, 120000);
});
