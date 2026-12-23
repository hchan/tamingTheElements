import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cleanGitEnv } from '../../tools/ci/pc-snapshot';
import { stripAmbientGitEnv } from '../setup/git-env';
import { gitInit } from './helpers/git-fixture';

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

  it('also drops hook-inherited config and quarantine vars, and a runner-set GIT_CONFIG_COUNT block', () => {
    const env: NodeJS.ProcessEnv = {
      GIT_CONFIG_PARAMETERS: "'core.hooksPath=/x'", GIT_QUARANTINE_PATH: '/q', GIT_REPLACE_REF_BASE: 'refs/r/',
      GIT_CONFIG_COUNT: '2', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '/x', GIT_CONFIG_KEY_1: 'a.b', GIT_CONFIG_VALUE_1: 'c',
    };
    stripAmbientGitEnv(env, 'git@example.com:o/r.git');
    for (const k of ['GIT_CONFIG_PARAMETERS', 'GIT_QUARANTINE_PATH', 'GIT_REPLACE_REF_BASE', 'GIT_CONFIG_KEY_1', 'GIT_CONFIG_VALUE_1']) expect(env[k], k).toBeUndefined();
    expect(env['GIT_CONFIG_COUNT']).toBe('1');
    expect(env['GIT_CONFIG_KEY_0']).toContain('pushInsteadOf');
    expect(Object.keys(env).filter((k) => k.startsWith('GIT_CONFIG_KEY_'))).toEqual(['GIT_CONFIG_KEY_0']);
  });

  it('a commit with no -c identity works even where git cannot auto-detect one (the Linux PC; Mac hostnames hide it)', () => {
    mkdirSync('.scratch', { recursive: true });
    const d = mkdtempSync(join(process.cwd(), '.scratch', 'ident-'));
    try {
      const env = { ...process.env, GIT_CONFIG_PARAMETERS: "'user.useConfigOnly=true'" };
      const git = (...a: string[]): string => execFileSync('git', a, { cwd: d, env, encoding: 'utf8', timeout: 60_000 });
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '--no-gpg-sign', '-m', 'x');
      expect(git('log', '-1', '--format=%ae')).toBe('tte-test@example.invalid\n');
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it('a git push to the real origin URL is rewritten to a dead path, never sent', () => {
    const origin = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', timeout: 60_000 }).trim();
    const out = execFileSync('git', ['ls-remote', '--get-url', 'origin'], { encoding: 'utf8', timeout: 60_000 }).trim();
    expect(out).toBe(origin);
    const push = execFileSync('git', ['remote', 'get-url', '--push', 'origin'], { encoding: 'utf8', timeout: 60_000 }).trim();
    expect(push).toContain('tte-test-push-blocked');
  });

  it('fixtures still work when the runner exports a GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE (a throwaway repo, never the real one)', () => {
    mkdirSync('.scratch', { recursive: true });
    const decoy = mkdtempSync(join(process.cwd(), '.scratch', 'decoy-'));
    try {
      gitInit(decoy, ['-b', 'main'], cleanGitEnv());
      const gd = join(decoy, '.git');
      const env = { ...process.env, GIT_DIR: gd, GIT_WORK_TREE: decoy, GIT_INDEX_FILE: join(gd, 'index') };
      const r = execFileSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', 'tests/repo/worktree-prune.test.ts', '-t', 'removes a merged clean worktree'], { env, encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] });
      expect(r).toContain('1 passed');
    } finally {
      rmSync(decoy, { recursive: true, force: true });
    }
  }, 240_000);
});
