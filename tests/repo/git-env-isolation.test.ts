import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanGitEnv } from '../../tools/ci/pc-snapshot';
import { stripAmbientGitEnv } from '../setup/git-env';

describe('git env isolation for repo tests', () => {
  it('stripAmbientGitEnv drops repo-selecting vars and blocks pushes to the real origin', () => {
    const env: NodeJS.ProcessEnv = { GIT_DIR: '/x', GIT_WORK_TREE: '/y', GIT_INDEX_FILE: '/z', PATH: 'p' };
    stripAmbientGitEnv(env, 'git@example.com:o/r.git');
    expect(env['GIT_DIR']).toBeUndefined();
    expect(env['GIT_WORK_TREE']).toBeUndefined();
    expect(env['GIT_INDEX_FILE']).toBeUndefined();
    expect(env['PATH']).toBe('p');
    expect(env['GIT_CONFIG_COUNT']).toBe('1');
    expect(env['GIT_CONFIG_VALUE_0']).toBe('git@example.com:o/r.git');
  });

  it('a git push to the real origin URL is rewritten to a dead path, never sent', () => {
    const origin = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
    const out = execFileSync('git', ['ls-remote', '--get-url', 'origin'], { encoding: 'utf8' }).trim();
    expect(out).toBe(origin);
    const push = execFileSync('git', ['remote', 'get-url', '--push', 'origin'], { encoding: 'utf8' }).trim();
    expect(push).toContain('tte-test-push-blocked');
  });

  it('fixtures still work when the runner exports a GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE (a throwaway repo, never the real one)', () => {
    mkdirSync('.scratch', { recursive: true });
    const decoy = mkdtempSync(join(process.cwd(), '.scratch', 'decoy-'));
    try {
      execFileSync('git', ['init', '-q', '-b', 'main', decoy], { env: cleanGitEnv() });
      const gd = join(decoy, '.git');
      const env = { ...process.env, GIT_DIR: gd, GIT_WORK_TREE: decoy, GIT_INDEX_FILE: join(gd, 'index') };
      const r = execFileSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', 'tests/repo/worktree-prune.test.ts', '-t', 'removes a merged clean worktree'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      expect(r).toContain('1 passed');
    } finally {
      rmSync(decoy, { recursive: true, force: true });
    }
  }, 240_000);
});
