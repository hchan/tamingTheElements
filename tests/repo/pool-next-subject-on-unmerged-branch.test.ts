import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

describe('pool:check --next: built on an unmerged branch without a done file', () => {
  const base = join(process.cwd(), '.scratch', 'pool-next-subject-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); });
  const env = { ...process.env, TTE_POOL_BATTERY: '90', GIT_CEILING_DIRECTORIES: base };
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', env, timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const idea = (t: string): string => `---\nstatus: idea\n---\n# ${t}\n`;

  it('a worktree-agent branch commit "Do X (slug-a)" makes slug-a a non-candidate', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/slug-a.md', idea('a'));
    put('ideas/brainstorm/slug-b.md', idea('b'));
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    g('checkout', '-q', '-b', 'worktree-agent-x');
    put('src.txt', 'x');
    g('add', '-A'); g('commit', '-q', '-m', 'Do X (slug-a)');
    g('checkout', '-q', 'main');
    g('checkout', '-q', '-b', 'worktree-agent-me');
    const r = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), '--next'], { cwd: repo, encoding: 'utf8', env, timeout: 120_000 });
    expect(r.stdout).toContain('candidate slug-b');
    expect(r.stdout).not.toContain('candidate slug-a');
  });
});
