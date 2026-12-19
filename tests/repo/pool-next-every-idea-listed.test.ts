import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { unlistedLines } from '../../tools/ci/pool-check-unlisted';

describe('unlistedLines (pure)', () => {
  it('lists only slugs no other line names, with the hide reason or a fallback', () => {
    const out = unlistedLines(['a', 'b', 'c', 'ab'], ['candidate a [small]', 'blocked ab: x'], new Map([['b', 'sim-yes']]), new Set(['a']));
    expect(out).toEqual(['hidden b: sim-yes', 'hidden c: filtered before --next (status, claim or done twin)']);
  });
});

describe('pool:check --next lists every brainstorm idea (CLI in a temp repo)', () => {
  const scratch = join(process.cwd(), '.scratch', 'pool-next-every-idea-test');
  mkdirSync(scratch, { recursive: true });
  const dirs: string[] = [];
  afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
  it('a sim:yes idea and an archon idea with no ready.md entry appear with a reason', () => {
    const repo = mkdtempSync(join(scratch, 'repo-'));
    dirs.push(repo);
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: scratch, TTE_POOL_BATTERY: '90' };
    const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', env, timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
    const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/plain-one.md', '---\nstatus: idea\nsim: no\npriority: high\n---\n# plain\n\nDo it.\n');
    put('ideas/brainstorm/simmy-two.md', '---\nstatus: idea\nsim: yes\npriority: high\n---\n# simmy\n\nDo it.\n');
    put('ideas/brainstorm/archon-three.md', '---\nstatus: idea\nsim: no\npriority: medium\n---\n# archon\n\nDo it.\n');
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    const out = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), '--next'], { cwd: repo, encoding: 'utf8', env, timeout: 120_000 }).stdout;
    expect(out).toContain('candidate plain-one');
    expect(out).toContain('hidden simmy-two: sim-yes');
    expect(out).toContain('hidden archon-three: archon');
  });
});
