import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

describe('pool:check --next stale-ideas line (CLI in a temp repo)', () => {
  const base = join(process.cwd(), '.scratch', 'pool-next-stale-ideas-cli-test');
  mkdirSync(base, { recursive: true });
  const dirs: string[] = [];
  afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
  const make = (merged: boolean): string => {
    const repo = mkdtempSync(join(base, 'repo-'));
    dirs.push(repo);
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: base };
    const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', env, timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
    const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/foo.md', '---\nstatus: idea\n---\n# foo\n\nDo the foo thing.\n');
    put('ideas/brainstorm/bar.md', '---\nstatus: idea\n---\n# bar\n\nDo the bar thing.\n');
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    if (merged) {
      g('checkout', '-q', '-b', 'feat');
      put('work.txt', 'x');
      g('add', '-A'); g('commit', '-q', '-m', 'implement foo');
      g('checkout', '-q', 'main');
      g('merge', '-q', '--no-ff', '-m', 'Merge implement foo (foo)', 'feat');
    }
    return repo;
  };
  const next = (repo: string): string => spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), '--next'], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, TTE_POOL_BATTERY: '90', GIT_CEILING_DIRECTORIES: base }, timeout: 120_000 }).stdout;

  it('prints the stale-ideas summary as the first line when a merged idea is still in brainstorm', () => {
    const out = next(make(true));
    expect(out.split('\n')[0]).toMatch(/^stale-ideas 1: foo/);
  });

  it('prints a ready-to-run idea:move fix line for the stale slug', () => {
    expect(next(make(true))).toMatch(/^fix: corepack pnpm -s idea:move foo done/m);
  });

  it('control: no implementing merge, no stale-ideas line', () => {
    expect(next(make(false))).not.toMatch(/^stale-ideas \d+:/m);
  });
});
