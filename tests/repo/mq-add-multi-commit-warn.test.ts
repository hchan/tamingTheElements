import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const guard = resolve('tools/ci/mq-add-guard.ts');

function fixture(): { repo: string; commit: (file: string, subject: string) => void } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), 'mq-multi-warn-'));
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  git('checkout', '-q', '-b', 'feat');
  return {
    repo,
    commit: (file, subject) => {
      mkdirSync(dirname(join(repo, file)), { recursive: true });
      writeFileSync(join(repo, file), `${subject}\n`);
      git('add', '-A');
      git('commit', '-q', '-m', subject);
    },
  };
}

function checks(repo: string): { status: number | null; stderr: string } {
  return spawnSync('corepack', ['pnpm', '-s', 'exec', 'tsx', guard, 'checks', 'feat', repo, 'Merge Work (wp-a)'], { cwd: resolve('.'), encoding: 'utf8', timeout: 120_000 });
}

describe('mq-add multi-commit warning scope', () => {
  it('idea, work and idea-done commits of the WP give no warning', () => {
    const { repo, commit } = fixture();
    commit('ideas/in-progress/wp-a.md', 'Idea file (wp-a)');
    commit('tools/thing.ts', 'Work (wp-a)');
    commit('ideas/done/wp-a.md', 'Move idea to done');
    const r = checks(repo);
    expect(r.status).toBe(0);
    expect(r.stderr).not.toContain('WARNING');
  });

  it('a commit with another WP id is warned about, alone', () => {
    const { repo, commit } = fixture();
    commit('ideas/in-progress/wp-a.md', 'Idea file (wp-a)');
    commit('tools/other.ts', 'Other work (wp-b)');
    commit('tools/thing.ts', 'Work (wp-a)');
    const r = checks(repo);
    expect(r.stderr).toContain('WARNING');
    expect(r.stderr).toContain('Other work (wp-b)');
    expect(r.stderr).not.toContain('Idea file (wp-a)');
    expect(r.stderr).not.toContain('Work (wp-a)');
  });
});
