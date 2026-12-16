import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FAILING_FIRST_MISSING, formatBuilderResult, parseBuilderResult, parseFailingFirst } from '../../tools/ci/builder-result';
import { gitInit } from './helpers/git-fixture';

const SCRATCH = resolve(__dirname, '../../.scratch');
const TSX = resolve('node_modules/.bin/tsx');
const CLI = resolve('tools/ci/builder-result.ts');
let fixture = '';
beforeAll(() => {
  mkdirSync(SCRATCH, { recursive: true });
  fixture = mkdtempSync(join(SCRATCH, 'builder-result-ff-'));
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH };
  gitInit(fixture, ['-b', 'main'], env);
  execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'fixture'], { cwd: fixture, env, stdio: 'ignore', timeout: 60_000 });
});
afterAll(() => { rmSync(fixture, { recursive: true, force: true }); });
const run = (...args: string[]) => spawnSync(TSX, [CLI, '--gate', 'skipped', '--reason', 'test', '--exit', '0', ...args], { encoding: 'utf8', cwd: fixture, timeout: 120_000, env: { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH } });

describe('builder:result failing-first field', () => {
  it('parses id, verdict and reason; absent and invalid are told apart', () => {
    expect(parseFailingFirst(['--failing-first', 't.test.ts', 'yes'])).toEqual({ value: 't.test.ts: yes' });
    expect(parseFailingFirst(['--failing-first', 't', 'n/a', 'docs only'])).toEqual({ value: 't: n/a (docs only)' });
    expect(parseFailingFirst(['--exit', '0'])).toEqual({ absent: true });
    expect(parseFailingFirst(['--failing-first', 't', 'maybe']).error).toContain('bad --failing-first');
    expect(parseFailingFirst(['--failing-first', 't', 'no']).error).toContain('needs a reason');
  });
  it('round-trips as a seventh line and older files still parse', () => {
    const base = { sha: 'a', gate: 'g', exit: 0, e2e: '', followups: [], clean: true, statusHash: 'h' };
    const t = formatBuilderResult({ ...base, failingFirst: 't: yes' });
    expect(parseBuilderResult(t)?.['failing first']).toBe('t: yes');
    expect(parseBuilderResult(formatBuilderResult(base))?.['failing first']).toBeUndefined();
  });
  it('the CLI writes the field, and flags its absence with MISSING plus a warning', () => {
    const ok = run('--failing-first', 'a.test.ts', 'yes');
    expect(ok.status).toBe(0);
    expect(readFileSync(join(fixture, '.scratch/builder-result.txt'), 'utf8')).toContain('failing first: a.test.ts: yes');
    const none = run();
    expect(none.status).toBe(0);
    expect(none.stderr).toContain('no --failing-first');
    expect(none.stdout).toContain(`failing first: ${FAILING_FIRST_MISSING}`);
    expect(run('--failing-first', 'a.test.ts', 'no').status).toBe(2);
  });
});
