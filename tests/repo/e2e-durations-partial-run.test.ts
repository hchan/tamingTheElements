import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mergeDurations } from '../../tools/ci/e2e-durations';
import type { Durations } from '../../tools/ci/touched-specs';

const dir = resolve('.scratch/e2e-durations-partial-run-test');
const results = resolve(dir, 'run/results.json');
const out = resolve(dir, 'durations.json');
const old: Durations = {
  schema: 1,
  source: 's',
  sha: 'x',
  recordedAt: 'r',
  smoke: { sec: 5, tests: 3 },
  specs: { 'a.spec.ts': { sec: 10, tests: 2, srcTests: 2 }, 'b.spec.ts': { sec: 20, tests: 4, srcTests: 4, upperBound: true } },
};
const run = (...args: string[]) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-durations.ts', '--from', results, '--sha', 'abc', '--write', ...args], {
    encoding: 'utf8',
    timeout: 180_000,
    env: { ...process.env, TTE_DURATIONS_PATH: out },
  });

describe('e2e-durations partial run', () => {
  beforeAll(() => {
    mkdirSync(resolve(dir, 'run'), { recursive: true });
    const spec = { title: 't', file: 'a.spec.ts', tests: [{ results: [{ duration: 30000 }] }] };
    writeFileSync(results, JSON.stringify({ config: { rootDir: '/x/tests/e2e' }, suites: [{ specs: [spec] }] }));
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('mergeDurations keeps rows of specs the run did not execute', () => {
    const next: Durations = { ...old, smoke: { sec: 0, tests: 0 }, specs: { 'a.spec.ts': { sec: 30, tests: 1 } } };
    const m = mergeDurations(old, next);
    expect(m.specs['b.spec.ts']).toEqual(old.specs['b.spec.ts']);
    expect(m.specs['a.spec.ts']?.sec).toBe(30);
    expect(m.smoke).toEqual(old.smoke);
  });

  it('--write changes only the executed spec; --full replaces the file', () => {
    writeFileSync(out, JSON.stringify(old));
    expect(run().status).toBe(0);
    const w = JSON.parse(readFileSync(out, 'utf8')) as Durations;
    expect(w.specs['a.spec.ts']?.sec).toBe(30);
    expect(w.specs['b.spec.ts']).toEqual(old.specs['b.spec.ts']);
    expect(run('--full').status).toBe(0);
    expect(Object.keys((JSON.parse(readFileSync(out, 'utf8')) as Durations).specs)).toEqual(['a.spec.ts']);
  });
});
