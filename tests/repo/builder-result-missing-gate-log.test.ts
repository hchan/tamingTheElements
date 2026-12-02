import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGateLog, readGateLog } from '../../tools/ci/builder-result';

describe('builder:result with a missing gate log', () => {
  it('readGateLog warns once and returns an empty log instead of throwing', () => {
    const warns: string[] = [];
    expect(readGateLog('.scratch/nope/missing.log', undefined, (m) => warns.push(m))).toBe('');
    expect(warns).toHaveLength(1);
    expect(warns[0]).toContain('gate log missing');
    expect(readGateLog(undefined)).toBe('');
  });
  const run = (...args: string[]) => spawnSync(resolve('node_modules/.bin/tsx'), ['tools/ci/builder-result.ts', '--exit', '0', ...args], { encoding: 'utf8' });
  it('--gate skipped: gate log omitted, "none" or missing gives no warning and exit 0', () => {
    for (const extra of [[], ['--gate-log', 'none'], ['--gate-log', '.scratch/nope/missing.log']]) {
      const r = run('--gate', 'skipped', '--reason', 'test', ...extra);
      expect(r.stderr).toBe('');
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
