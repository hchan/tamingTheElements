import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const TSX = join(ROOT, 'node_modules', '.bin', 'tsx');
const run = (...args: string[]) => spawnSync(TSX, ['tools/ci/idea-move-stale.ts', ...args], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
const ideasStatus = (): string => execFileSync('git', ['-C', ROOT, 'status', '--porcelain', '--', 'ideas', 'docs'], { encoding: 'utf8', timeout: 60_000 });

describe('idea-move-stale argument parsing', () => {
  for (const bad of ['--dryrun', '--dry_run', '--comit', 'stray']) {
    it(`rejects ${bad} with exit 2 and usage, changing nothing`, () => {
      const before = ideasStatus();
      const r = run(bad);
      expect(r.status).toBe(2);
      expect(r.stderr.toLowerCase()).toContain('usage');
      expect(ideasStatus()).toBe(before);
    });
  }

  it('--help prints usage and exits 0', () => {
    const r = run('--help');
    expect(r.status).toBe(0);
    expect(r.stdout.toLowerCase()).toContain('usage');
  });

  it('--dry-run still previews', () => {
    const before = ideasStatus();
    const r = run('--dry-run');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('idea-move-stale: moved');
    expect(ideasStatus()).toBe(before);
  });

  it('--commit and --dry-run stay mutually exclusive', () => {
    expect(run('--commit', '--dry-run').status).toBe(2);
  });
});
