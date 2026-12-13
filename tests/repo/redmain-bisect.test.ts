import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { bisectRedMain, blameCandidates, firstFailing, type Probe, type Run } from '../../tools/ci/redmain-bisect';

const run: Run = (args, cwd) => {
  const r = spawnSync('git', args, { timeout: 60_000, cwd, encoding: 'utf8' });
  return { code: r.status ?? 1, stdout: r.stdout };
};
const g = (cwd: string, ...a: string[]): string => execFileSync('git', a, { timeout: 60_000, cwd, encoding: 'utf8' }).trim();
let dirs: string[] = [];
afterEach(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); dirs = []; });

/** main with: base, merge m1 (adds a.txt), m2 (adds b.txt), m3 (adds c.txt). `bad` is the file whose presence makes the probe fail. */
function makeRepo(): { dir: string; base: string; merges: string[] } {
  const dir = mkdtempSync(join(resolve('.scratch'), 'redmain-bisect-'));
  dirs.push(dir);
  g(dir, 'init', '-q', '-b', 'main');
  g(dir, 'config', 'user.email', 't@t');
  g(dir, 'config', 'user.name', 't');
  g(dir, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(dir, 'README'), 'x');
  g(dir, 'add', '.');
  g(dir, 'commit', '-qm', 'base');
  const base = g(dir, 'rev-parse', 'HEAD');
  const merges: string[] = [];
  for (const f of ['a.txt', 'b.txt', 'c.txt']) {
    g(dir, 'checkout', '-qb', `wp-${f}`, 'main');
    writeFileSync(join(dir, f), f);
    g(dir, 'add', '.');
    g(dir, 'commit', '-qm', `add ${f}`);
    g(dir, 'checkout', '-q', 'main');
    g(dir, 'merge', '-q', '--no-ff', '-m', `Merge ${f} (WP-${f})`, `wp-${f}`);
    merges.push(g(dir, 'rev-parse', 'HEAD'));
  }
  return { dir, base, merges };
}
const probeFile = (bad: string): Probe => (_sha, wt) => (existsSync(join(wt, bad)) ? 'fail' : 'pass');

describe('redmain pure helpers', () => {
  it('blameCandidates matches by path or basename', () => {
    const m = new Map([['s1', ['src/a.ts']], ['s2', ['tests/e2e/x.spec.ts']]]);
    expect(blameCandidates(m, ['x.spec.ts'])).toEqual(['s2']);
    expect(blameCandidates(m, ['nope'])).toEqual([]);
  });
  it('firstFailing finds the first red and refuses skips', () => {
    const shas = ['a', 'b', 'c', 'd'];
    expect(firstFailing(shas, (s) => (s >= 'c' ? 'fail' : 'pass'))).toBe(2);
    expect(firstFailing(shas, () => 'skip')).toBe(-1);
  });
});

describe('bisectRedMain on a temp repo with 3 --no-ff merges', () => {
  it('finds the culprit by bisect when blame is ambiguous, and removes the worktree', () => {
    const { dir, base, merges } = makeRepo();
    const wt = join(dir, '.claude/worktrees/redmain-bisect');
    mkdirSync(join(dir, '.claude/worktrees'), { recursive: true });
    const r = bisectRedMain({ repo: dir, worktree: wt, lastGreen: base, red: merges[2] as string, failingFiles: ['zzz.spec.ts'], run, probe: probeFile('b.txt') });
    expect(r.kind).toBe('culprit');
    if (r.kind !== 'culprit') return;
    expect(r.culprit).toBe(merges[1]);
    expect(r.confidence).toBe('bisect');
    expect(r.singleMerge).toBe(true);
    expect(r.interacting).toBe(false);
    expect(r.subject).toContain('b.txt');
    expect(existsSync(wt)).toBe(false);
    expect(g(dir, 'worktree', 'list').split('\n')).toHaveLength(1);
  });
  it('uses cheap blame when one merge touches the failing file', () => {
    const { dir, base, merges } = makeRepo();
    const wt = join(dir, 'wt');
    const r = bisectRedMain({ repo: dir, worktree: wt, lastGreen: base, red: merges[2] as string, failingFiles: ['c.txt'], run, probe: probeFile('c.txt') });
    expect(r.kind === 'culprit' && r.confidence === 'blame' && r.culprit === merges[2]).toBe(true);
  });
  it('classifies a probe that passes on the red sha as flaky', () => {
    const { dir, base, merges } = makeRepo();
    let n = 0;
    const r = bisectRedMain({ repo: dir, worktree: join(dir, 'wt'), lastGreen: base, red: merges[2] as string, failingFiles: ['c.txt'], run, probe: () => (n++ === 0 ? 'fail' : 'pass') });
    expect(r.kind).toBe('flaky');
    expect(existsSync(join(dir, 'wt'))).toBe(false);
  });
  it('flags an interacting culprit (fails only with another merge)', () => {
    const { dir, base, merges } = makeRepo();
    // fails when both a.txt and b.txt exist: the culprit (m2) alone on last-green is green.
    const probe: Probe = (_s, wt) => (existsSync(join(wt, 'a.txt')) && existsSync(join(wt, 'b.txt')) ? 'fail' : 'pass');
    const r = bisectRedMain({ repo: dir, worktree: join(dir, 'wt'), lastGreen: base, red: merges[2] as string, failingFiles: ['zzz'], run, probe });
    expect(r.kind === 'culprit' && r.culprit === merges[1] && r.interacting).toBe(true);
    expect(readFileSync(join(dir, 'README'), 'utf8')).toBe('x');
  });
});
