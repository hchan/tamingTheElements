import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { verifySleepLog } from '../../tools/ci/nightly-watch-sleep-verify';

describe('nightly watcher sleep verdict', () => {
  it('fails when there is no watcher activity', () => {
    expect(verifySleepLog('', true).code).toBe(2);
  });
  it('passes while the watcher still waits after wake', () => {
    expect(verifySleepLog('nightly:watch: waiting for raw-1\n', true).ok).toBe(true);
  });
  it('flags an early collect while the job runs, and names gpu:wait exit 1', () => {
    const v = verifySleepLog('nightly:watch: waiting for raw-1\nnightly:watch: raw-1 ended (gpu:wait exit 1)\n', true);
    expect(v.code).toBe(1);
    expect(v.message).toContain('tools/gpu-queue/jobs.ts');
  });
  it('accepts a collect once the job really ended', () => {
    const log = 'nightly:watch: waiting for raw-1\nnightly:watch: raw-1 ended (gpu:wait exit 0)\nnightly:watch: collect-and-fix exit 0\n';
    expect(verifySleepLog(log, false).ok).toBe(true);
  });
  it('only judges the newest watch run', () => {
    const log = 'nightly:watch: waiting for a\nnightly:watch: a ended (gpu:wait exit 0)\nnightly:watch: waiting for b\n';
    expect(verifySleepLog(log, true).ok).toBe(true);
  });

  describe('cli', () => {
    const run = (...a: string[]) =>
      spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/nightly-watch-sleep-verify.ts', ...a], { timeout: 120_000, encoding: 'utf8' });
    it('rejects an unknown flag with exit 2 and usage', () => {
      const r = run('log', '--job-runing');
      expect(r.status).toBe(2);
      expect(r.stderr).toContain('usage:');
    });
    it('prints a clean message for an unreadable file', () => {
      const r = run('.scratch/does-not-exist.log');
      expect(r.status).toBe(2);
      expect(r.stderr).not.toMatch(/\bat /);
      expect(r.stderr.trim().split('\n')).toHaveLength(1);
    });
  });
});
