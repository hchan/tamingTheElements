import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { blockedByReason, blockerSlugs, unmergedDeps } from '../../tools/ci/pool-check-deps';

const idea = (bb: string): string => `---\nstatus: idea\nblocked-by: ${bb}\n---\n# x`;
const doneSet = new Set(['merged-dep', 'archon-luminance-tour-view', 'mvc-assists-and-tag']);
const openSet = new Set(['hot-dot-abilities', 'giant-heroes-size-for-speed', 'mvc-team-meter-and-dhc']);
const done = (s: string): boolean => doneSet.has(s);
const isIdea = (s: string): boolean => doneSet.has(s) || openSet.has(s);

describe('pool:check blocked-by dependencies (pure)', () => {
  it('blocks on a dependency not merged to main and names it', () => {
    expect(blockedByReason(idea('branch-only-dep'), done, isIdea)).toBe('branch-only-dep not merged to main');
    expect(blockedByReason(idea('merged-dep, other-dep'), done, isIdea)).toBe('other-dep not merged to main');
  });
  it('unblocks once every named dependency is done on main', () => {
    expect(blockedByReason(idea('merged-dep'), done, isIdea)).toBeUndefined();
    expect(blockedByReason(idea('none'), done, isIdea)).toBeUndefined();
    expect(blockerSlugs('rock-and-roll and merged-dep')).toEqual(['rock-and-roll', 'merged-dep']);
  });
  it('real values: notes and free text beside slugs do not hide a dependency', () => {
    expect(unmergedDeps(idea('mvc-team-meter-and-dhc (shared meter design)'), done, isIdea)).toEqual(['mvc-team-meter-and-dhc']);
    expect(unmergedDeps(idea('mvc-assists-and-tag (Tag rules)'), done, isIdea)).toEqual([]);
    expect(unmergedDeps(idea('owner design approval; hot-dot-abilities'), done, isIdea)).toEqual(['hot-dot-abilities']);
    expect(unmergedDeps(idea('art-director approval; giant-heroes-size-for-speed (related, sim)'), done, isIdea)).toEqual(['giant-heroes-size-for-speed']);
    expect(blockedByReason(idea('archon-luminance-tour-view, no sim claim while night NOT PUSHED'), done, isIdea)).toBeUndefined();
    expect(blockedByReason(idea('owner design call'), done, isIdea)).toBe('owner design call');
  });
});

describe('pool:check blocked-by dependencies (CLI in a temp repo)', () => {
  const base = join(process.cwd(), '.scratch', 'pool-check-deps-test');
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, 'repo-'));
  afterAll(() => { rmSync(repo, { recursive: true, force: true }); rmSync(base, { recursive: true, force: true }); });
  const g = (...a: string[]): void => { const r = spawnSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 }); if (r.status !== 0) throw new Error(r.stderr); };
  const put = (rel: string, text: string): void => { mkdirSync(join(repo, rel, '..'), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const run = (args: string[]) => spawnSync(tsx, [script, ...args], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TTE_POOL_BATTERY: '90' } });
  const claims = (): string[] => { const d = join(repo, '.git/tte-locks/claims'); return existsSync(d) ? readdirSync(d) : []; };

  it('exit 20 and no claim for a dep done only on a branch, 0 for a dep done on main; --next lists accordingly', () => {
    g('init', '-q', '-b', 'main');
    put('.claude/agent-pool.on', '');
    put('ideas/done/dep-a.md', '---\nstatus: done\n---\n# dep a');
    put('ideas/brainstorm/needs-a.md', idea('dep-a (note)'));
    put('ideas/brainstorm/needs-b.md', idea('dep-b'));
    put('ideas/brainstorm/free-one.md', idea('none'));
    g('add', '-A'); g('commit', '-q', '-m', 'base');
    g('checkout', '-q', '-b', 'feat');
    put('ideas/done/dep-b.md', '---\nstatus: done\n---\n# dep b');
    g('add', '-A'); g('commit', '-q', '-m', 'dep-b done on branch only');

    const b = run(['needs-b', '--claim', '--no-wait']);
    expect(b.status).toBe(20);
    expect(b.stdout).toContain('dep-b not merged to main');
    expect(claims()).toEqual([]);
    const plain = run(['needs-b']);
    expect(plain.status).toBe(20);

    const next = run(['--next']);
    expect(next.stdout).toContain('candidate free-one');
    expect(next.stdout).toContain('candidate needs-a');
    expect(next.stdout).not.toContain('candidate needs-b');
    expect(next.stdout).toContain('blocked-by needs-b: dep-b not merged to main');
    const a = run(['needs-a', '--claim', '--no-wait']);
    expect(a.status).toBe(0);
    expect(claims()).toHaveLength(1);

    put('ideas/brainstorm/needs-owner.md', idea('owner'));
    put('ideas/brainstorm/mixed-open.md', idea('owner approval; dep-b-open'));
    put('ideas/brainstorm/dep-b-open.md', idea('none'));
    put('ideas/brainstorm/mixed-done.md', idea('dep-a, waiting on owner note'));
    g('add', '-A'); g('commit', '-q', '-m', 'free text ideas');
    const o = run(['needs-owner', '--claim', '--no-wait']);
    expect(o.status).toBe(20);
    expect(o.stdout + o.stderr).toContain('blocked-by needs-owner: owner');
    const m = run(['mixed-open', '--claim', '--no-wait']);
    expect(m.status).toBe(20);
    const md = run(['mixed-done', '--claim', '--no-wait']);
    expect(md.status).not.toBe(20); // 0, or 19 when launch pacing holds it after the claim above
  });

  it('a dep merged by commit subject, older than 400 commits and with no done file, is stale: --next lists it and pool:check accepts it', () => {
    g('checkout', '-q', 'main');
    put('ideas/brainstorm/needs-c.md', idea('dep-c'));
    g('add', '-A'); g('commit', '-q', '-m', 'Build c (dep-c)');
    const filler = Array.from({ length: 401 }, (_, n) => `commit refs/heads/main\ncommitter t <t@t> ${String(1_700_000_000 + n)} +0000\ndata 6\nfiller\n${n === 0 ? 'from refs/heads/main^0\n' : ''}\n`).join('');
    const imported = spawnSync('git', ['-C', repo, 'fast-import', '--quiet'], { input: filler, encoding: 'utf8', timeout: 60_000 });
    expect(imported.status).toBe(0);

    const next = run(['--next']);
    expect(next.stdout).toContain('candidate needs-c');
    expect(next.stdout).toContain('stale blocked-by dep-c (needs-c)');
    expect(next.stdout).not.toContain('blocked-by needs-c:');
    expect(run(['needs-c']).status).toBe(0);
  });
});

describe('pool:check Progress "Blocked:" note', () => {
  const none = (): boolean => false;
  const withProg = (...secs: string[]): string => `---\nstatus: idea\n---\n# x\n${secs.join('\n')}`;
  it('treats a last-Progress Blocked: line as blocked, printed with its reason', () => {
    expect(blockedByReason(withProg('## Progress\n\nBlocked: sim emits no events'), none, none)).toBe('Blocked: sim emits no events');
    expect(blockedByReason(withProg('## Progress\n\n- built the feed'), none, none)).toBeUndefined();
  });
  it('a later Progress section without the note clears it', () => {
    expect(blockedByReason(withProg('## Progress\nBlocked: old', '## Progress (later)\n- built the feed'), none, none)).toBeUndefined();
    expect(blockedByReason(withProg('## Progress\nBlocked: old', '## Progress (later)\nBlocked: still'), none, none)).toBe('Blocked: still');
  });
  it('free-text blocked-by stays blocked', () => {
    expect(blockedByReason('---\nblocked-by: owner call\n---\n', none, none)).toBe('owner call');
  });
});
