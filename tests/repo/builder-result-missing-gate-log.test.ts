import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadGateLog, readGateLog } from '../../tools/ci/builder-result';
import { gitInit } from './helpers/git-fixture';

// Run the CLI inside a fixture repo (a main branch, nothing ahead), so the real repo's branch subjects and
// .scratch/builder-result.txt never leak into stderr or get overwritten.
const SCRATCH = resolve(__dirname, '../../.scratch');
const TSX = resolve('node_modules/.bin/tsx');
const CLI = resolve('tools/ci/builder-result.ts');
let fixture = '';
beforeAll(() => {
  mkdirSync(SCRATCH, { recursive: true });
  fixture = mkdtempSync(join(SCRATCH, 'builder-result-fixture-'));
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH };
  gitInit(fixture, ['-b', 'main'], env);
  execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'fixture'], { cwd: fixture, env, stdio: 'ignore', timeout: 60_000 });
});
afterAll(() => { rmSync(fixture, { recursive: true, force: true }); });

describe('builder:result with a missing gate log', () => {
  it('readGateLog warns once and returns an empty log instead of throwing', () => {
    const warns: string[] = [];
    expect(readGateLog('.scratch/nope/missing.log', undefined, (m) => warns.push(m))).toBe('');
    expect(warns).toHaveLength(1);
    expect(warns[0]).toContain('gate log missing');
    expect(readGateLog(undefined)).toBe('');
  });
  const run = (...args: string[]) => spawnSync(TSX, [CLI, '--exit', '0', ...args], { encoding: 'utf8', cwd: fixture, timeout: 120_000, env: { ...process.env, GIT_CEILING_DIRECTORIES: SCRATCH } });
  it('--gate skipped: gate log omitted, "none" or missing gives no warning and exit 0', () => {
    for (const extra of [[], ['--gate-log', 'none'], ['--gate-log', '.scratch/nope/missing.log']]) {
      const r = run('--gate', 'skipped', '--reason', 'test', '--failing-first', 'gate-log-test', 'n/a', 'gate-log test', ...extra);
      // The fixture repo has no tools/ci/e2e-durations.json, so the srcTests guard prints its documented skip notice; nothing else is allowed.
      expect(r.stderr.trim()).toBe('guard skipped: tools/ci/e2e-durations.json unreadable');
      expect(r.status).toBe(0);
    }
  });
  it('a claimed gate with a missing or omitted gate log is a loud error and non-zero exit', () => {
    for (const extra of [[], ['--gate-log', 'none'], ['--gate-log', '.scratch/nope/missing.log']]) {
      const r = run('--gate', 'gate:commit', ...extra);
      expect(r.stderr).toContain('error: --gate gate:commit');
      expect(r.stderr).not.toContain('ENOENT');
      expect(r.status).toBe(1);
    }
    // gate:fast only falls back to the default .scratch/gate-fast.log when no path is given (gate-fast-log.test.ts)
    const r = run('--gate', 'gate:fast', '--gate-log', '.scratch/nope/missing.log');
    expect(r.stderr).toContain('error: --gate gate:fast');
    expect(r.status).toBe(1);
  });
  it('loadGateLog reads a present log for a claimed gate', () => {
    expect(loadGateLog('gate:fast', 'x.log', () => 'ok')).toEqual({ text: 'ok', error: null });
  });
});
