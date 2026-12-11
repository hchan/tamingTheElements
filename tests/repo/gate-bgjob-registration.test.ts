import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { registerBgjob } from '../../tools/ci/e2e-bgjob';
import { repoRoot as root } from './helpers/repo-root';

describe('gate runs count as background jobs for the stop hook', () => {
  it('registerBgjob with kind "gate" writes a gate-named file and removes it on unregister', () => {
    const scratch = join(root, '.scratch', 'gate-bgjob-test');
    mkdirSync(scratch, { recursive: true });
    const locks = mkdtempSync(join(scratch, 'locks-'));
    try {
      const off = registerBgjob('/wt/x', process.pid, { TTE_LOCK_ROOT: locks }, 'gate');
      const files = readdirSync(join(locks, 'bgjobs'));
      expect(files).toEqual([`x-gate-${String(process.pid)}.json`]);
      off();
      expect(existsSync(join(locks, 'bgjobs', files[0] as string))).toBe(false);
    } finally {
      rmSync(locks, { recursive: true, force: true });
    }
  });
  it.each(['gate.ts', 'gate-fast.ts'])('tools/ci/%s registers itself as a gate bgjob', (f) => {
    const src = readFileSync(join(root, 'tools/ci', f), 'utf8');
    expect(src).toMatch(/registerBgjob\(process\.cwd\(\), process\.pid, process\.env, 'gate'\)/);
  });
});
