import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';

const TSX = resolve('node_modules/.bin/tsx');
const SCRIPT = resolve('tools/ci/pool-log.ts');
const SCRATCH = resolve('.scratch/pool-log-test');
let repo: string;
let n = 0;

beforeEach(() => {
  repo = join(SCRATCH, `r${String(process.pid)}-${String(n++)}`);
  mkdirSync(repo, { recursive: true });
  gitInit(repo);
});
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

const run = (...args: string[]) => spawnSync(TSX, [SCRIPT, ...args], { cwd: repo, encoding: 'utf8', timeout: 60_000 });
const logLines = (): Array<Record<string, unknown>> =>
  readFileSync(join(repo, '.git', 'tte-gate', 'pool-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);

describe('tools/ci/pool-log.ts (pnpm pool:log)', () => {
  it('appends one JSON line with parsed flags and echoes it', () => {
    const r = run('my-slug', '--tool-calls', '12', '--files', '3', '--checks', 'a,b', '--already-done', 'y', '--outcome', 'dup');
    expect(r.status).toBe(0);
    const [e] = logLines();
    expect(e).toMatchObject({ slug: 'my-slug', toolCalls: 12, files: 3, checks: 'a,b', alreadyDone: true, outcome: 'dup' });
    expect(typeof e?.ts).toBe('number');
    expect(JSON.parse(r.stdout)).toEqual(e);
  });

  it('defaults optional flags and appends rather than overwrites', () => {
    run('one', '--tool-calls', '1');
    run('two', '--tool-calls', '2');
    const lines = logLines();
    expect(lines.map((l) => l.slug)).toEqual(['one', 'two']);
    expect(lines[0]).toMatchObject({ files: 0, checks: '', alreadyDone: false, outcome: 'merged' });
  });

  it.each([
    [[]],
    [['bad slug!', '--tool-calls', '5']],
    [['s', '--tool-calls', '-1']],
    [['s', '--files', 'x']],
    [['s', '--bogus', '1']],
    [['s', 'extra']],
  ])('usage error (exit 2) and no log for %j', (args) => {
    const r = run(...args);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage: pnpm pool:log');
    expect(() => logLines()).toThrow();
  });
});
