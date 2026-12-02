import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readGateLog } from '../../tools/ci/builder-result';

describe('builder:result with a missing gate log', () => {
  it('readGateLog warns once and returns an empty log instead of throwing', () => {
    const warns: string[] = [];
    expect(readGateLog('.scratch/nope/missing.log', undefined, (m) => warns.push(m))).toBe('');
    expect(warns).toHaveLength(1);
    expect(warns[0]).toContain('gate log missing');
    expect(readGateLog(undefined)).toBe('');
  });
  it('the CLI exits 0 and warns (no ENOENT crash) when --gate-log does not exist', () => {
    const bin = resolve('node_modules/.bin/tsx');
    const r = spawnSync(bin, ['tools/ci/builder-result.ts', '--gate', 'skipped', '--reason', 'test', '--gate-log', '.scratch/nope/missing.log', '--exit', '0'], { encoding: 'utf8' });
    expect(r.stderr).toContain('gate log missing');
    expect(r.stderr).not.toContain('ENOENT');
    expect(r.status).toBe(0);
  });
});
