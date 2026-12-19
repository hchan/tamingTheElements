import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lutimesSync, mkdirSync, readdirSync, symlinkSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { harvestIdeas, lastReflogEntryMs, queuedBranches, splitStatus } from '../../tools/dev/worktree-classify';
import { parseSalvageLine, selectExpired } from '../../tools/dev/worktree-salvage-expire';
import { parseArgs, parseWorktreeList, run, type PruneOptions } from '../../tools/dev/worktree-prune';

const base = join(process.cwd(), '.scratch');
mkdirSync(base, { recursive: true });
const root = mkdtempSync(join(base, 'wtprune-'));
const savedPath = process.env['PATH'];
afterAll(() => { if (savedPath !== undefined) process.env['PATH'] = savedPath; rmSync(root, { recursive: true, force: true }); });

const g = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });

const HOUR = 3_600_000;
const opts = (o: Partial<PruneOptions> = {}): PruneOptions => ({ apply: false, minAge: 60, max: 25, salvage: false, classes: false, ...o });

let n = 0;
let repo = '';
let home = '';
let lines: string[] = [];
// One clock per test, frozen in beforeEach: fixture ages and the prune run both measure from it, so slow setup under load cannot shift them.
let NOW = 0;

// One template repo (init + commit) is built once; each test gets a copy (no worktrees exist yet, so no absolute paths to fix).
const template = join(root, 'template');
beforeAll(() => {
  // A real `lsof -a -d cwd` over every process costs about 0.6 s per run() on a busy Mac and no fixture here has a process in a worktree;
  // a shim with the same -Fn output format (this process only) keeps the snapshot parse path and drops the machine-wide scan.
  const shim = join(root, 'shim');
  mkdirSync(shim, { recursive: true });
  writeFileSync(join(shim, 'lsof'), '#!/bin/sh\nprintf \'p%s\\nn%s\\n\' "$PPID" "$PWD"\n', { mode: 0o755 });
  process.env['PATH'] = `${shim}:${savedPath ?? ''}`;
  mkdirSync(template, { recursive: true });
  g(template, 'init', '-q', '-b', 'main');
  mkdirSync(join(template, 'ideas', 'brainstorm'), { recursive: true });
  writeFileSync(join(template, 'a.txt'), 'one\n');
  writeFileSync(join(template, 'ideas', 'brainstorm', 'old.md'), 'old\n');
  g(template, 'add', '.');
  g(template, 'commit', '-q', '-m', 'init');
});

beforeEach(() => {
  n++;
  const dir = join(root, `r${String(n)}`);
  repo = join(dir, 'main');
  home = join(dir, 'home');
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(home, 'claudetmp'), { recursive: true });
  cpSync(template, repo, { recursive: true });
  lines = [];
  NOW = Date.now();
});

/** Rewrite every file mtime and the newest reflog entry epoch to `hoursAgo` (file mtime of logs/HEAD stays "now"). */
function age(wt: string, hoursAgo: number): void {
  const t = new Date(NOW - hoursAgo * HOUR);
  execFileSync('find', [wt, '-name', '.git', '-prune', '-o', '-exec', 'touch', '-h', '-t', fmt(t), '{}', '+'], { timeout: 60_000 });
  const gd = /gitdir: (.+)/.exec(readFileSync(join(wt, '.git'), 'utf8'))?.[1]?.trim() ?? '';
  const log = join(gd, 'logs', 'HEAD');
  const rows = readFileSync(log, 'utf8').split('\n');
  const epoch = String(Math.floor(t.getTime() / 1000));
  writeFileSync(log, rows.map((r) => r.replace(/ (\d{9,}) ([+-]\d{4})(?=\t|$)/, ` ${epoch} $2`)).join('\n'));
}

function fmt(d: Date): string {
  const p = (x: number): string => String(x).padStart(2, '0');
  return `${String(d.getFullYear())}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}.${p(d.getSeconds())}`;
}

function wt(name: string, o: { commit?: boolean; untracked?: Record<string, string>; edit?: boolean; hoursAgo?: number; dir?: string } = {}): string {
  const p = join(o.dir ?? join(repo, '.claude', 'worktrees'), name);
  g(repo, 'worktree', 'add', '-q', p, '-b', `b-${name}`, 'main');
  if (o.commit) { writeFileSync(join(p, 'own.txt'), name); g(p, 'add', '.'); g(p, 'commit', '-q', '-m', `own ${name}`); }
  if (o.edit) writeFileSync(join(p, 'a.txt'), 'edited\n');
  for (const [f, c] of Object.entries(o.untracked ?? {})) { mkdirSync(join(p, f, '..'), { recursive: true }); writeFileSync(join(p, f), c); }
  age(p, o.hoursAgo ?? 72);
  return p;
}

const go = (o: Partial<PruneOptions> = {}, extra: { queueFile?: string; home?: string } = {}): void => {
  run(opts(o), { repo, home: extra.home ?? home, nowMs: NOW, frozenClock: true, queueFile: extra.queueFile, log: (s) => { lines.push(s); } });
};
const branches = (): string[] => g(repo, 'branch', '--format=%(refname:short)').split('\n').filter(Boolean);

describe('worktree-prune fixtures', () => {
  it('removes a merged clean worktree and deletes its branch', () => {
    const p = wt('m1');
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
    expect(branches()).not.toContain('b-m1');
  });

  it('salvages untracked idea files to refs/salvage and prints a harvest line', () => {
    const p = wt('m2', { untracked: { 'ideas/brainstorm/x.md': 'new idea\n' } });
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
    expect(g(repo, 'show', 'refs/salvage/m2:ideas/brainstorm/x.md')).toBe('new idea\n');
    expect(lines.some((l) => l.startsWith('harvest') && l.includes('ideas/brainstorm/x.md'))).toBe(true);
  });

  it('salvages on a host with no git identity (PC gate had none)', () => {
    const p = wt('noid', { untracked: { 'ideas/brainstorm/z.md': 'z\n' } });
    const saved = { ...process.env };
    const empty = join(root, 'empty-gitconfig');
    writeFileSync(empty, '');
    for (const k of ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL']) Reflect.deleteProperty(process.env, k);
    Object.assign(process.env, { GIT_CONFIG_GLOBAL: empty, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.useConfigOnly', GIT_CONFIG_VALUE_0: 'true' });
    try { go({ apply: true }); } finally { for (const k of Object.keys(process.env)) if (!(k in saved)) Reflect.deleteProperty(process.env, k); Object.assign(process.env, saved); }
    expect(existsSync(p)).toBe(false);
    expect(g(repo, 'show', 'refs/salvage/noid:ideas/brainstorm/z.md')).toBe('z\n');
  });

  it('salvages tracked edits only with --salvage', () => {
    const p = wt('m3', { edit: true });
    go({ apply: true });
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.startsWith('keep') && l.includes('tracked-edits'))).toBe(true);
    go({ apply: true, salvage: true });
    expect(existsSync(p)).toBe(false);
    expect(g(repo, 'show', 'refs/salvage/m3:a.txt')).toBe('edited\n');
    expect(g(repo, 'rev-parse', 'refs/salvage/m3^')).toBe(g(repo, 'rev-parse', 'main'));
  });

  it('keeps a worktree with an untracked file over 5 MB (large-untracked)', () => {
    const p = wt('big', { edit: true, untracked: { 'art/big.bin': 'x'.repeat(6 * 1024 * 1024) } });
    go({ apply: true, salvage: true });
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.startsWith('keep') && l.includes('large-untracked'))).toBe(true);
  });

  it('removes an idle unmerged clean worktree but keeps the branch ref', () => {
    const p = wt('u1', { commit: true, hoursAgo: 48 });
    const tip = g(repo, 'rev-parse', 'b-u1').trim();
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
    expect(g(repo, 'rev-parse', 'b-u1').trim()).toBe(tip);
    expect(lines.some((l) => l.includes('kept branch b-u1 (1 ahead)'))).toBe(true);
  });

  it('keeps an unmerged worktree whose newest reflog entry is 1 h old', () => {
    const p = wt('young', { commit: true, hoursAgo: 1.5 });
    go({ apply: true });
    expect(existsSync(p)).toBe(true);
  });

  it('judges idleness by the reflog entry time, not logs/HEAD mtime', () => {
    const p = wt('gc', { hoursAgo: 72 });
    const gd = /gitdir: (.+)/.exec(readFileSync(join(p, '.git'), 'utf8'))?.[1]?.trim() ?? '';
    const now = new Date();
    utimesSync(join(gd, 'logs', 'HEAD'), now, now);
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
  });

  it('keeps a recent reflog entry even when every file is old', () => {
    const p = wt('fresh', { hoursAgo: 72 });
    const gd = /gitdir: (.+)/.exec(readFileSync(join(p, '.git'), 'utf8'))?.[1]?.trim() ?? '';
    const e = Math.floor(Date.now() / 1000);
    writeFileSync(join(gd, 'logs', 'HEAD'), readFileSync(join(gd, 'logs', 'HEAD'), 'utf8').replace(/ (\d{9,}) ([+-]\d{4})\t/g, ` ${String(e)} $2\t`));
    go({ apply: true });
    expect(existsSync(p)).toBe(true);
  });

  it('keeps a branch listed in the merge queue file', () => {
    const p = wt('queued', { commit: true, hoursAgo: 72 });
    const q = join(root, `queue${String(n)}.md`);
    writeFileSync(q, '- [ ] b-queued | id | risk:normal | wt:x | head:y | gate:fast | added:z\n');
    go({ apply: true }, { queueFile: q });
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.includes('merge-queue'))).toBe(true);
  });

  it('keeps a locked worktree with a live pid and a file newer than 30 min', () => {
    const p = wt('lk', { hoursAgo: 72 });
    g(repo, 'worktree', 'lock', '--reason', `agent (pid ${String(process.pid)})`, p);
    const t = new Date(Date.now() - 20 * 60_000);
    utimesSync(join(p, 'a.txt'), t, t);
    go({ apply: true, minAge: 10 });
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.includes('locked-live'))).toBe(true);
  });

  it('unlocks and removes a locked worktree whose owner is gone and files are old', () => {
    const p = wt('lk2', { hoursAgo: 72 });
    g(repo, 'worktree', 'lock', '--reason', 'agent (pid 2147483000)', p);
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
  });

  it('never touches worktrees under HOME/claudetmp', () => {
    const p = wt('ct', { hoursAgo: 72, dir: join(home, 'claudetmp') });
    go({ apply: true });
    expect(existsSync(p)).toBe(true);
  });

  it('dry run changes nothing and prints the plan and class table', () => {
    const p = wt('dry', { untracked: { 'ideas/brainstorm/y.md': 'y\n' } });
    go();
    expect(existsSync(p)).toBe(true);
    expect(branches()).toContain('b-dry');
    expect(g(repo, 'for-each-ref', 'refs/salvage')).toBe('');
    expect(lines.some((l) => l.startsWith('would remove'))).toBe(true);
    expect(lines.some((l) => /^M2b\s/.test(l))).toBe(true);
  });

  it('respects --max', () => {
    const a = wt('x1');
    const b = wt('x2');
    go({ apply: true, max: 1 });
    expect([existsSync(a), existsSync(b)].filter(Boolean)).toHaveLength(1);
  });

  it('prunes fixtures when the main checkout itself sits under a dir named nightly-wt', () => {
    const outer = join(root, `nightly-wt-${String(n)}`);
    repo = join(outer, 'main');
    mkdirSync(repo, { recursive: true });
    g(repo, 'init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'a.txt'), 'one\n');
    g(repo, 'add', '.');
    g(repo, 'commit', '-q', '-m', 'init');
    const p = wt('nest');
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
  });

  it('still protects a worktree whose own path is nightly-wt', () => {
    const p = wt('nightly-wt', { dir: join(repo, '.scratch') });
    go({ apply: true });
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.includes('protected'))).toBe(true);
  });
});

describe('young worktrees and orphan dirs', () => {
  const orphan = (name: string, files: Record<string, string>, hoursAgo: number): string => {
    const p = join(repo, '.claude', 'worktrees', name);
    mkdirSync(p, { recursive: true });
    writeFileSync(join(p, '.git'), `gitdir: ${join(repo, '.git', 'worktrees', name)}\n`);
    for (const [f, c] of Object.entries(files)) { mkdirSync(join(p, f, '..'), { recursive: true }); writeFileSync(join(p, f), c); }
    const t = new Date(NOW - hoursAgo * HOUR);
    const walk = (d: string): void => {
      for (const e of readdirSync(d, { withFileTypes: true })) { const q = join(d, e.name); if (e.isDirectory()) walk(q); else lutimesSync(q, t, t); }
      utimesSync(d, t, t);
    };
    walk(p);
    return p;
  };

  it('keeps a worktree created 90 min ago under the default 120 min guard, removes it at 60', () => {
    const p = wt('fresh2', { hoursAgo: 1.5 });
    go({ apply: true, minAge: 120 });
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.includes('recent-reflog'))).toBe(true);
    go({ apply: true, minAge: 60 });
    expect(existsSync(p)).toBe(false);
  });

  it('removes an old unregistered orphan dir holding only .git and node_modules', () => {
    const p = orphan('gone', { 'node_modules/x/y.js': 'x' }, 72);
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
  });

  it('removes a leftover dir whose node_modules is a symlink without touching the target', () => {
    const target = join(home, 'claudetmp', 'keep');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, 'f'), 'f');
    const p = orphan('linked', {}, 72);
    symlinkSync(target, join(p, 'node_modules'));
    utimesSync(p, new Date(Date.now() - 72 * HOUR), new Date(Date.now() - 72 * HOUR));
    go({ apply: true });
    expect(existsSync(p)).toBe(false);
    expect(existsSync(join(target, 'f'))).toBe(true);
  });

  it('keeps an orphan dir with real content, a young orphan, and prints why', () => {
    const work = orphan('work', { 'src/a.ts': 'x' }, 72);
    const young = orphan('young', {}, 0);
    go({ apply: true });
    expect(existsSync(work)).toBe(true);
    expect(existsSync(young)).toBe(true);
    expect(lines.some((l) => l.includes('keep orphan') && l.includes('has content'))).toBe(true);
    expect(lines.some((l) => l.includes('keep orphan') && l.includes('young'))).toBe(true);
  });

  it('dry run only reports an orphan', () => {
    const p = orphan('dry', {}, 72);
    go();
    expect(existsSync(p)).toBe(true);
    expect(lines.some((l) => l.includes('would remove orphan'))).toBe(true);
  });
});

describe('worktree-prune pure helpers', () => {
  it('parses porcelain output', () => {
    const l = parseWorktreeList('worktree /r\nHEAD a\nbranch refs/heads/main\n\nworktree /r/w\nHEAD b\nbranch refs/heads/x\nlocked pid 5\n\nworktree /r/d\nHEAD c\ndetached\n');
    expect(l.map((e) => e.branch)).toEqual(['main', 'x', null]);
    expect(l.map((e) => e.locked)).toEqual([false, true, false]);
    expect(l[2]?.detached).toBe(true);
  });

  it('defaults to a dry run with 25 per batch and a 120 min idle window', () => {
    expect(parseArgs([])).toEqual({ apply: false, minAge: 120, max: 25, salvage: false, classes: false });
    expect(parseArgs(['--apply', '--max', '3', '--salvage', '--classes'])).toMatchObject({ apply: true, max: 3, salvage: true, classes: true });
    expect(() => parseArgs(['--min-age', 'x'])).toThrow(/min-age/);
    expect(() => parseArgs(['--force'])).toThrow(/Unknown argument/);
  });

  it('reads the reflog entry epoch, not a file time', () => {
    expect(lastReflogEntryMs('0 1 A <a@b> 1000 +0000\tcommit: x\n0 1 A <a@b> 1700000000 +0100\tcheckout: y\n')).toBe(1_700_000_000_000);
    expect(lastReflogEntryMs('')).toBeNull();
  });

  it('splits status, parses queue rows and filters harvest', () => {
    expect(splitStatus(' M a.txt\n?? b.txt\n')).toEqual({ tracked: ['a.txt'], untracked: ['b.txt'] });
    expect([...queuedBranches('- [ ] one | x\n- [x] two | y\n')]).toEqual(['one']);
    expect(harvestIdeas(['ideas/a.md', 'ideas/b.md', 'src/c.md'], (p) => p === 'ideas/a.md')).toEqual(['ideas/b.md']);
  });
});

describe('--expire-salvage', () => {
  const salvageAt = (name: string, daysAgo: number): void => {
    const when = `${String(Math.floor((Date.now() - daysAgo * 86_400_000) / 1000))} +0000`;
    const tree = g(repo, 'rev-parse', 'HEAD^{tree}').trim();
    const env = { ...process.env, GIT_COMMITTER_DATE: when, GIT_AUTHOR_DATE: when };
    const c = execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit-tree', tree, '-m', `salvage ${name}`], { cwd: repo, env, encoding: 'utf8', timeout: 60_000 }).trim();
    g(repo, 'update-ref', `refs/salvage/${name}`, c);
  };
  const refs = (): string[] => g(repo, 'for-each-ref', '--format=%(refname)').split('\n').filter(Boolean);

  it('selectExpired picks only old refs/salvage entries', () => {
    const now = 100 * 86_400_000;
    const mk = (ref: string, d: number) => ({ ref, commitMs: now - d * 86_400_000, subject: '' });
    const got = selectExpired([mk('refs/salvage/a', 20), mk('refs/salvage/b', 3), mk('refs/heads/c', 90)], now, 14);
    expect(got.map((r) => r.ref)).toEqual(['refs/salvage/a']);
  });

  it('undated salvage refs are kept, dated old ones still expire', () => {
    const now = 100 * 86_400_000;
    expect(selectExpired([{ ref: 'refs/salvage/x', commitMs: NaN, subject: '' }], now, 14)).toEqual([]);
    const undated = parseSalvageLine('refs/salvage/x\t\tsubj');
    expect(Number.isNaN(undated.commitMs)).toBe(true);
    expect(selectExpired([undated, parseSalvageLine('refs/salvage/y')], now, 14)).toEqual([]);
    const old = parseSalvageLine('refs/salvage/o\t1000\tsubj');
    expect(old.commitMs).toBe(1_000_000);
    expect(selectExpired([old], now, 14).map((r) => r.ref)).toEqual(['refs/salvage/o']);
  });

  it('dry run lists, --apply deletes only old salvage refs and leaves other refs', () => {
    salvageAt('old', 30);
    salvageAt('new', 1);
    g(repo, 'branch', 'keepme');
    expect(parseArgs(['--expire-salvage']).expireSalvage).toBe(14);
    expect(parseArgs(['--expire-salvage', '3', '--apply']).expireSalvage).toBe(3);
    go({ expireSalvage: 14 });
    expect(lines.join('\n')).toMatch(/would delete refs\/salvage\/old .*salvage old/);
    expect(refs()).toContain('refs/salvage/old');
    lines = [];
    go({ expireSalvage: 14, apply: true });
    expect(refs()).not.toContain('refs/salvage/old');
    expect(refs()).toContain('refs/salvage/new');
    expect(refs()).toContain('refs/heads/keepme');
  });
});
