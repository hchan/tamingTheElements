import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { restamp, publishRestamp, type RefreshRun } from '../../tools/ci/e2e-restamp';
import type { Durations } from '../../tools/ci/touched-specs';

const old: Durations = { schema: 1, source: 's', sha: 'x', recordedAt: 'r', smoke: { sec: 0, tests: 0 }, specs: { 'arcade-weather.spec.ts': { sec: 175, tests: 2, srcTests: 2 }, 'keep.spec.ts': { sec: 9, tests: 1, srcTests: 1 } } };
const fixture = { config: { rootDir: '/x/tests/e2e' }, suites: [{ specs: [{ title: 't', file: 'arcade-weather.spec.ts', tests: [{ results: [{ duration: 20000, startTime: '2026-12-22T00:00:00.000Z' }] }, { results: [{ duration: 26000, startTime: '2026-12-22T00:00:20.000Z' }] }] }] }] };

describe('e2e-durations auto refresh', () => {
  it('rewrites a stale row from a results.json and leaves specs that did not run alone', () => {
    const r = restamp(old, fixture, { source: 'nightly', sha: 'abc', recordedAt: 'now' });
    expect(r.next.specs['arcade-weather.spec.ts']?.sec).toBe(46);
    expect(r.next.specs['keep.spec.ts']).toEqual(old.specs['keep.spec.ts']);
  });
  it('nightly collect is wired to publish the proposal as a branch', () => {
    expect(readFileSync(resolve('tools/ci/e2e-restamp.ts'), 'utf8')).toContain('publishRestamp(repo, proposal');
    expect(readFileSync(resolve('tools/ci/nightly-e2e.ts'), 'utf8')).toContain('d.now(), (l) => d.out(`${l}\\n`), spawnRun)');
  });
  it('publishRestamp publishes nothing when the proposal equals the file', () => {
    const calls: string[][] = [];
    const run: RefreshRun = (c, a, cwd) => { calls.push([c, ...a, `@${cwd}`]); return { code: 0, stdout: '' }; };
    expect(publishRestamp(resolve('.'), resolve('tools/ci/e2e-durations.json'), 'abcdef0123', run, new Date(0))).toBeUndefined();
    expect(calls).toEqual([]);
  });
}, 240000);
