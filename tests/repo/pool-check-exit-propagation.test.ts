import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';
const scripts = (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts;

/**
 * A claim counts only on exit 0, so a missing toolchain must never exit 0 (2026-12-01 report:
 * `tsx: command not found` read as a recorded claim). The script must be a bare `tsx ...` call,
 * and running it with no tsx on PATH must exit non-zero.
 */
describe('pool:check exit propagation', () => {
  it('the pool:check script is a bare tsx call with no exit-swallowing operator', () => {
    expect(scripts['pool:check']).toMatch(/^(sh tools\/ci\/ensure-deps\.sh && )?tsx tools\/ci\/pool-check\.ts$/);
  });

  it('no pool:* or merge:* script swallows its exit code', () => {
    for (const [name, cmd] of Object.entries(scripts)) {
      if (!/^(pool|merge):/.test(name)) continue;
      expect(cmd, name).not.toMatch(/\|\||;\s*(true|exit 0)|\|\s*(tee|tail|head|cat)\b/);
    }
  });

  it('exits non-zero when tsx is not on PATH', () => {
    const r = spawnSync('sh', ['-c', scripts['pool:check'] ?? 'exit 99'], {
      encoding: 'utf8',
      cwd: ROOT,
      timeout: 60_000,
      env: { PATH: '/usr/bin:/bin' },
    });
    expect(r.stderr).toMatch(/tsx/);
    expect(r.status).not.toBe(0);
  });
});
