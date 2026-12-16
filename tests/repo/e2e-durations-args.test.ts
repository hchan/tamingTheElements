import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const dir = resolve('.scratch/e2e-durations-args-test');
const results = resolve(dir, 'run/results.json');
const bad = resolve(dir, 'bad/results.json');
const out = resolve(dir, 'durations.json');

const run = (...args: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-durations.ts', ...args], {
    encoding: 'utf8',
    timeout: 180_000,
    env: { ...process.env, TTE_DURATIONS_PATH: out },
  });

describe('e2e-durations argument handling', () => {
  beforeAll(() => {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(resolve(dir, 'run'), { recursive: true });
    mkdirSync(resolve(dir, 'bad'), { recursive: true });
    writeFileSync(results, JSON.stringify({ config: { rootDir: '/x/tests/e2e' }, suites: [] }));
    writeFileSync(bad, '{"suites": [');
  });

  it('rejects an unknown flag with usage and exit 2', () => {
    const r = run('--from', results, '--bogus');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/unknown flag --bogus/);
    expect(r.stderr).toMatch(/usage/);
  });

  it('rejects --sha with no value', () => {
    const r = run('--from', results, '--sha');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--sha needs a value/);
  });

  it('rejects --sha followed by another flag and writes nothing', () => {
    const r = run('--from', results, '--sha', '--write');
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--sha needs a value/);
    expect(existsSync(out)).toBe(false);
  });

  it('reports a corrupt --from file without a stack trace and writes nothing', () => {
    const r = run('--from', bad, '--sha', 'abc', '--write');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`e2e:durations: cannot parse ${bad}`);
    expect(r.stderr).not.toMatch(/\n\s+at /);
    expect(existsSync(out)).toBe(false);
  });
});
