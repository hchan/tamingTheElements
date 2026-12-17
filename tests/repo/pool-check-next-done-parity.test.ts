import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claimDoneReason } from '../../tools/ci/pool-check';
import { blockerLines } from '../../tools/ci/pool-check-next';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

const TSX = resolve('node_modules/.bin/tsx');
const SCRIPT = resolve('tools/ci/pool-check.ts');
let repo: string;
beforeEach(() => { repo = mkdtempSync(join(scratchRoot(), 'pool-next-done-')); });
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 });
const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
const idea = (slug: string): string => `---\nstatus: idea\n---\n# Idea ${slug}\nDo the ${slug} thing.\n`;
const next = (): string => {
  put('.claude/agent-pool.on', ''); // untracked opt-in flag, so --next is not a no-op
  return spawnSync(TSX, [SCRIPT, '--next'], { cwd: repo, encoding: 'utf8', timeout: 120_000 }).stdout;
};

describe('pool:check --next applies the claim done checks', () => {
  it('an idea in brainstorm and done on main is not a candidate, even from a stale checkout', () => {
    g('init', '-q', '-b', 'main');
    put('ideas/brainstorm/twin.md', idea('twin'));
    put('ideas/brainstorm/open.md', idea('open'));
    g('add', '-A'); g('commit', '-qm', 'init');
    g('branch', 'stale');
    put('ideas/done/twin.md', idea('twin'));
    g('add', '-A'); g('commit', '-qm', 'move twin to done');
    g('checkout', '-q', 'stale'); // working tree lacks ideas/done/twin.md; main has it
    const out = next();
    expect(out).toContain('candidate open');
    expect(out).not.toContain('candidate twin');
    expect(out).toContain('blocked twin: done');
  });

  it('an idea done on an unmerged branch is not a candidate and is labelled', () => {
    g('init', '-q', '-b', 'main');
    put('ideas/brainstorm/queued.md', idea('queued'));
    put('ideas/brainstorm/open.md', idea('open'));
    g('add', '-A'); g('commit', '-qm', 'init');
    g('checkout', '-qb', 'builder-1');
    put('ideas/done/queued.md', idea('queued'));
    g('add', '-A'); g('commit', '-qm', 'done (queued)');
    g('checkout', '-q', 'main');
    const out = next();
    expect(out).toContain('candidate open');
    expect(out).not.toContain('candidate queued');
    expect(out).toContain('blocked queued: done on unmerged branch');
  });

  it('claimDoneReason: main done file or a queued branch is done, else undefined', () => {
    const git = (() => '') as (a: string[]) => string;
    expect(claimDoneReason('s', [], git, (p) => p === 'ideas/done/s.md', undefined, undefined, () => undefined)).toBe('ideas/done file exists');
    expect(claimDoneReason('s', [], git, () => false, undefined, undefined, () => 'done on unmerged branch b (awaiting merge)')).toMatch(/unmerged branch b/);
    expect(claimDoneReason('s', [], git, () => false, undefined, undefined, () => undefined)).toBeUndefined();
  });

  it('blockerLines labels an unmerged done idea', () => {
    const ctx = { isDone: () => 'unmerged' as const, running: new Set<string>(), simHold: false };
    expect(blockerLines([{ slug: 'q', text: idea('q') }], ctx)).toEqual(['blocked q: done on unmerged branch']);
  });

  it('a prefix-variant idea whose done twin is on an unmerged branch is not a candidate', () => {
    g('init', '-q', '-b', 'main');
    put('ideas/brainstorm/fix-the-thing-minus-1.md', idea('fix-the-thing-minus-1'));
    put('ideas/brainstorm/open.md', idea('open'));
    g('add', '-A'); g('commit', '-qm', 'init');
    g('checkout', '-qb', 'builder-1');
    put('ideas/done/fix-the-thing.md', idea('fix-the-thing'));
    g('add', '-A'); g('commit', '-qm', 'done (fix-the-thing)');
    g('checkout', '-q', 'main');
    const out = next();
    expect(out).toContain('candidate open');
    expect(out).not.toContain('candidate fix-the-thing-minus-1');
  });

  it('a prefix-variant idea whose done twin is on main is hidden from a stale checkout', () => {
    g('init', '-q', '-b', 'main');
    put('ideas/brainstorm/fix-the-thing-minus-1.md', idea('fix-the-thing-minus-1'));
    put('ideas/brainstorm/open.md', idea('open'));
    g('add', '-A'); g('commit', '-qm', 'init');
    g('branch', 'stale');
    put('ideas/done/fix-the-thing.md', idea('fix-the-thing'));
    g('add', '-A'); g('commit', '-qm', 'done twin');
    g('checkout', '-q', 'stale');
    const out = next();
    expect(out).toContain('candidate open');
    expect(out).not.toContain('candidate fix-the-thing-minus-1');
  });
});
