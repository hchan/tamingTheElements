import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { hasDoneTwin, launchableIdeas } from '../../tools/ci/pool-check-next';
import { doneTwinOf, launchableDrop } from '../../tools/ci/pool-check-prefilter';
import { everyIdeaLines } from '../../tools/ci/pool-check-unlisted';

describe('--next names every idea it drops before partitionNext', () => {
  it('doneTwinOf names the matching done slug', () => {
    expect(doneTwinOf('a-b-c-owner', new Set(['a-b-c', 'x']))).toBe('a-b-c');
    expect(doneTwinOf('a-b', new Set(['a-b-c']))).toBeUndefined();
  });
  it('launchableDrop gives one reason per rule and undefined for a kept idea', () => {
    const none = new Set<string>();
    expect(launchableDrop({ slug: 'x', text: '---\nstatus: parked\n---\n' }, none, none)).toMatch(/held/);
    expect(launchableDrop({ slug: 'x', text: '---\nstatus: idea\n---\n# x\n' }, none, none)).toBeUndefined();
  });
  it('launchableDrop and doneTwinOf agree with launchableIdeas and hasDoneTwin', () => {
    const texts = ['---\nstatus: idea\n---\n', '---\nstatus: done\n---\n', '---\nstatus: idea\n---\n## Plan\n', '---\nstatus: idea\nblocked-by: owner\n---\n', 'needs the PC to run'];
    const none = new Set<string>();
    for (const text of texts) {
      expect(launchableIdeas([{ slug: 'x', text }], none, none).length === 1).toBe(launchableDrop({ slug: 'x', text }, none, none) === undefined);
    }
    for (const d of [['a-b-c'], ['a-b-c-d'], ['a-b'], ['z']]) expect(hasDoneTwin('a-b-c-e', new Set(d))).toBe(doneTwinOf('a-b-c-e', new Set(d)) !== undefined);
  });
  it('everyIdeaLines uses the pre-filter reason instead of the generic fallback', () => {
    const out = { candidates: 'none', blocked: [], summary: [], rest: [] };
    const lines = everyIdeaLines(['a-b-c-d'], out, [], { shown: [], why: new Map() }, [], undefined, new Map([['a-b-c-d', 'done twin a-b-c']]));
    expect(lines).toEqual(['hidden a-b-c-d: done twin a-b-c']);
  });
});

describe('pool:check --next in a temp repo', () => {
  const scratch = join(process.cwd(), '.scratch', 'pool-next-prefilter-test');
  mkdirSync(scratch, { recursive: true });
  const dirs: string[] = [];
  afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
  it('an idea hidden by a done-twin prefix prints its twin, not the generic line', () => {
    const repo = mkdtempSync(join(scratch, 'repo-'));
    dirs.push(repo);
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: scratch, TTE_POOL_BATTERY: '90' };
    const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', env, timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
    const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/brainstorm/plain-one.md', '---\nstatus: idea\nsim: no\npriority: high\n---\n# plain\n\nDo it.\n');
    put('ideas/brainstorm/combo-polish-playtest.md', '---\nstatus: idea\nsim: no\npriority: high\n---\n# playtest\n\nDo it.\n');
    put('ideas/done/combo-polish-playtest-slice.md', '---\nstatus: done\n---\n# slice\n');
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    const out = spawnSync(join(process.cwd(), 'node_modules/.bin/tsx'), [join(process.cwd(), 'tools/ci/pool-check.ts'), '--next'], { cwd: repo, encoding: 'utf8', env, timeout: 120_000 }).stdout;
    expect(out).toContain('candidate plain-one');
    expect(out).toContain('hidden combo-polish-playtest: done twin combo-polish-playtest-slice');
    expect(out).not.toContain('filtered before --next');
  });
});
