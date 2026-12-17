import {
  execFileSync, spawnSync,
} from 'node:child_process';
import {
  mkdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  afterEach, beforeEach, describe, expect, it,
} from 'vitest';
import {
  BATTERY_FLOOR_PCT, EXIT_BATTERY_LOW, batteryPct, batteryVerdict, parseBatteryPct,
} from '../../tools/ci/pool-battery';
import {
  REASON_SLICES_DONE, REASON_STATUS_DONE, greenGateLiftsNotPushed, simHoldFor,
} from '../../tools/ci/pool-check-next';
import {
  slugDoneReason, directCommitDone, queuedDoneReason, CLAIM_STALE_MS, doneReason, EXIT_NO_IDEA, ideaGate, firstReader, ideaFiles, EXIT_SHARED_BUSY, EXIT_SIM_BUSY, isSimBrief, lockVerdict, pacingVerdict, EXIT_PACING, PACING_GAP_LOW_LOAD_MS, PACING_MAX_IN_WINDOW_LOW_LOAD, PACING_LOW_LOAD, parseArgs, readClaims, readBriefFiles, overlapHolders, filesOverlap, EXIT_FILES_OVERLAP, releaseClaims, writeClaims, type Brief,
} from '../../tools/ci/pool-check';
import { scratchDir } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

let root: string;
beforeEach(() => { root = scratchDir('pool-check-'); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const T0 = 1_000_000_000;
const brief = (slug: string, o: Partial<Brief> = {}): Brief => ({ slug, files: [], shared: [], sim: false, ...o });

describe('pool-check', () => {
  it('parseArgs rejects a --sim value that is not exactly yes or no', () => {
    for (const bad of [['x', '--sim', 'yse'], ['x', '--sim'], ['x', '--sim', '--claim'], ['x', '--sim=']]) expect(parseArgs(bad)).toBeUndefined();
    expect(parseArgs(['x', '--sim', 'yes'])).toMatchObject({ brief: { sim: true }, simNo: false });
    expect(parseArgs(['x', '--sim', 'no'])).toMatchObject({ simNo: true });
    expect(parseArgs(['x', '--sim=no', '--claim'])).toMatchObject({ simNo: true, claim: true });
  });

  it('parseArgs takes a path or .md slug and --flag=value; missing idea names slug and folders', () => {
    expect(parseArgs(['ideas/brainstorm/zz.md', '--files=a', '--sim=no'])).toMatchObject({ simNo: true, brief: { slug: 'zz', files: ['a'] } });
    expect(parseArgs(['zz', '--files', 'a', '--bogus'])).toBeUndefined();
    const g = ideaGate('zz-nope', false, false, () => undefined);
    expect(g?.code).toBe(EXIT_NO_IDEA);
    expect(g?.reason).toContain('"zz-nope"');
    expect(g?.reason).toContain('ideas/brainstorm/zz-nope.md');
    expect(g?.reason).toContain('ideas/in-progress/zz-nope.md');
  });

  it('ideaFiles reads exactly the paths of the Files: sentence; none gives []', () => {
    const t = '# x\n\nFiles: tools/ci/pool-check.ts and its test, `docs/a.md`. Test: a claim. No src/core.\n';
    expect(ideaFiles(t)).toEqual(['tools/ci/pool-check.ts', 'docs/a.md']);
    expect(ideaFiles('no such line')).toEqual([]);
    expect(parseArgs(['zz', '--claim', '--files', 'none'])).toMatchObject({ filesGiven: true });
    expect(parseArgs(['zz', '--claim'])).toMatchObject({ filesGiven: false });
  });

  it('a src/core file makes a sim:no brief a sim brief', () => {
    expect(isSimBrief(brief('a', { files: ['src/core/x.ts'] }))).toBe(true);
    expect(isSimBrief(brief('a', { files: ['src/ui/x.ts'] }))).toBe(false);
    expect(isSimBrief(brief('a', { sim: true }))).toBe(true);
  });

  it('second claim on the same shared file gives 11; own claim and other files are free', () => {
    writeClaims(root, brief('one', { shared: ['docs/REPO-MAP.md'] }), '/w1', T0);
    const claims = readClaims(root, T0);
    expect(lockVerdict(brief('two', { shared: ['docs/REPO-MAP.md'] }), claims).code).toBe(EXIT_SHARED_BUSY);
    expect(lockVerdict(brief('two', { files: ['package.json'] }), claims).code).toBe(0);
    expect(lockVerdict(brief('one', { shared: ['docs/REPO-MAP.md'] }), claims).code).toBe(0);
  });

  it('overlapping --files globs name the holder (exit 23); no --files never overlaps', () => {
    writeClaims(root, brief('one', { files: ['tools/ci/pool-check*.ts', 'src/ui/a.ts'] }), '/w1', T0);
    const two = brief('two', { files: ['./tools/ci/pool-check-next.ts'] });
    const h = overlapHolders(two, readBriefFiles(root), T0);
    expect(h).toHaveLength(1);
    expect(h[0]).toContain('one');
    expect(EXIT_FILES_OVERLAP).toBe(23);
    expect(overlapHolders(brief('three', { files: ['src/ui/b.ts'] }), readBriefFiles(root), T0)).toEqual([]);
    expect(overlapHolders(brief('four'), readBriefFiles(root), T0)).toEqual([]);
    expect(overlapHolders(brief('one', { files: ['src/ui/a.ts'] }), readBriefFiles(root), T0)).toEqual([]);
    expect(overlapHolders(two, readBriefFiles(root), T0 + CLAIM_STALE_MS + 1)).toEqual([]);
    releaseClaims(root, 'one');
    expect(overlapHolders(two, readBriefFiles(root), T0)).toEqual([]);
    expect(filesOverlap('tools/ci/*.ts', 'tools/ci/pool*.ts')).toBe(true);
    expect(filesOverlap('src/**/*.ts', 'src/ui/a.ts')).toBe(true);
    expect(filesOverlap('src/ui/*.ts', 'src/core/a.ts')).toBe(false);
  });

  it('readBriefFiles skips malformed brief records instead of crashing overlapHolders', () => {
    const dir = join(root, 'briefs');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'a.json'), 'null');
    writeFileSync(join(dir, 'b.json'), '{}');
    writeFileSync(join(dir, 'c.json'), JSON.stringify({ slug: 'x', files: 'a.ts', since: 1 }));
    writeFileSync(join(dir, 'd.json'), JSON.stringify({ slug: 'ok', files: ['a.ts'], since: T0 }));
    const got = readBriefFiles(root);
    expect(got).toEqual([{ slug: 'ok', files: ['a.ts'], since: T0 }]);
    expect(() => overlapHolders(brief('me', { files: ['a.ts'] }), got, T0)).not.toThrow();
  });

  it('a second sim brief gives 12, even when labelled sim:no', () => {
    writeClaims(root, brief('one', { sim: true }), '/w1', T0);
    expect(lockVerdict(brief('two', { files: ['src/core/y.ts'] }), readClaims(root, T0)).code).toBe(EXIT_SIM_BUSY);
  });

  it('relaxed claim rules: slug-only claim, idea in the worktree, refusals name their protection', () => {
    // 1) a non-sim, non-shared brief with no files records only its slug claim and blocks nobody
    expect(parseArgs(['plain', '--claim'])).toMatchObject({ claim: true, brief: { slug: 'plain', files: [] } });
    writeClaims(root, brief('plain'), '/w1', T0);
    const claims = readClaims(root, T0);
    expect([...claims.keys()]).toEqual(['slug:plain']);
    expect(claims.get('slug:plain')?.slug).toBe('plain');
    expect(lockVerdict(brief('other', { files: ['src/ui/a.ts'] }), claims).code).toBe(0);
    expect(lockVerdict(brief('plain'), claims).code).toBe(0);
    // 2) an idea that exists only in the claiming worktree is not a ghost; none anywhere still gives 13
    const main = (): string | undefined => undefined;
    const tree = (p: string): string | undefined => (p === 'ideas/brainstorm/mine.md' ? '# mine\n' : undefined);
    expect(ideaGate('mine', false, false, main)?.code).toBe(EXIT_NO_IDEA);
    expect(ideaGate('mine', false, false, firstReader(main, tree))).toBeUndefined();
    expect(ideaGate('nowhere', false, false, firstReader(main, tree))?.code).toBe(EXIT_NO_IDEA);
    expect(firstReader(() => 'main text', tree)('ideas/brainstorm/mine.md')).toBe('main text');
    // an idea moved to ideas/done on the caller's own branch is accepted, not a ghost (exit 13)
    const doneTree = (p: string): string | undefined => (p === 'ideas/done/mine.md' ? '# mine\n' : undefined);
    expect(ideaGate('mine', false, false, firstReader(main, doneTree))).toBeUndefined();
    // 3) refusals say which protection caused them
    writeClaims(root, brief('holder', { shared: ['package.json'] }), '/w2', T0);
    writeClaims(root, brief('simmer', { sim: true }), '/w3', T0);
    const all = readClaims(root, T0);
    expect(lockVerdict(brief('x', { shared: ['package.json'] }), all)).toEqual({ code: EXIT_SHARED_BUSY, busy: 'shared file package.json held by holder' });
    expect(lockVerdict(brief('y', { sim: true }), all).busy).toMatch(/^sim slot held by simmer/);
  });

  it('claims go stale after 6 h and release frees them', () => {
    writeClaims(root, brief('one', { shared: ['package.json'] }), '/w1', T0);
    expect(readClaims(root, T0 + CLAIM_STALE_MS + 1).size).toBe(0);
    writeClaims(root, brief('one', { shared: ['package.json'] }), '/w1', T0);
    releaseClaims(root, 'wt-one');
    expect(readClaims(root, T0).size).toBe(0);
  });

  it('release drops a claim so a second claim succeeds; unknown slug releases nothing', () => {
    writeClaims(root, brief('one', { shared: ['package.json'] }), '/w1', T0);
    expect(lockVerdict(brief('two', { shared: ['package.json'] }), readClaims(root, T0)).code).toBe(EXIT_SHARED_BUSY);
    expect(releaseClaims(root, 'one')).toBe(2);
    expect(lockVerdict(brief('two', { shared: ['package.json'] }), readClaims(root, T0)).code).toBe(0);
    expect(releaseClaims(root, 'nope')).toBe(0);
  });

  it('slugDoneReason: a merge subject alone is not done while the idea is open', () => {
    const slug = 'ko-fx-shot-zoom-flake-baseline';
    const text = `# t\n\n## Progress\n- DONE slice: baseline run and sample-robust spec fix\n`;
    const git = (() => `928a8f653 Merge Merge ${slug} (${slug})\n28070ca22 Make spec robust (${slug})\n`) as (a: string[]) => string;
    const exists = (p: string) => p === `ideas/brainstorm/${slug}.md`;
    expect(doneReason(slug, [], git, exists, () => text)).toBeUndefined();
    expect(slugDoneReason(slug, [], git, exists, () => text)).toBeUndefined();
  });

  it('slugDoneReason: real repo, open idea ignores merge subjects; ideas/done or no idea file counts', () => {
    const repo = join(root, 'md');
    mkdirSync(join(repo, 'ideas/brainstorm'), { recursive: true });
    mkdirSync(join(repo, 'ideas/in-progress'), { recursive: true });
    mkdirSync(join(repo, 'ideas/done'), { recursive: true });
    const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 });
    g('init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'ideas/brainstorm/s.md'), '# Something else\nopen work');
    writeFileSync(join(repo, 'ideas/in-progress/t.md'), '# Other\nopen work');
    g('add', '-A'); g('commit', '-qm', 'init');
    g('commit', '-q', '--allow-empty', '-m', 'Merge Merge part one (s)');
    g('commit', '-q', '--allow-empty', '-m', 'Merge Merge part one (t)');
    const git = (a: string[]): string => g(...a);
    const has = (p: string): boolean => { try { execFileSync('git', ['-C', repo, 'cat-file', '-e', `HEAD:${p}`], { stdio: 'ignore', timeout: 60_000 }); return true; } catch { return false; } };
    expect(slugDoneReason('s', [], git, has, () => '# Something else\nopen work')).toBeUndefined();
    expect(slugDoneReason('t', [], git, has, () => '# Other\nopen work')).toBeUndefined();
    expect(slugDoneReason('s', [], git, has, () => '# x', 'merged: abc Merge Merge part one (s)')).toBeUndefined();
    expect(slugDoneReason('s', [], git, has, () => '# x', 'commit subject matches idea title: abc Merge Merge part one (s)')).toBeUndefined();
    expect(slugDoneReason('s', [], git, has, () => '# x', 'all Files touched on main since 2026-11-01')).toBeUndefined();
    expect(slugDoneReason('s', [], git, has, () => '# x', 'progress note: blocked')).toBeUndefined();
    expect(slugDoneReason('s', [], git, has, () => '# x', REASON_STATUS_DONE)).toBe(REASON_STATUS_DONE);
    expect(slugDoneReason('s', [], git, has, () => '# x', REASON_SLICES_DONE)).toBe(REASON_SLICES_DONE);
    g('rm', '-q', 'ideas/brainstorm/s.md');
    g('commit', '-qm', 'remove draft');
    expect(slugDoneReason('s', [], git, has, () => undefined)).toMatch(/Merge Merge part one/);
    writeFileSync(join(repo, 'ideas/done/t.md'), '# Other');
    g('add', '-A'); g('commit', '-qm', 'done');
    expect(slugDoneReason('t', [], git, has, () => undefined)).toBe('ideas/done file exists');
  });

  it('directCommitDone: a plain fix commit (slug) on main with no open idea file is done; an open draft or filing commit is not', () => {
    const git = ((a: string[]) => (a.includes('--grep=s') ? 'a54aaa3 Fix the thing (s)\n' : '')) as (a: string[]) => string;
    expect(slugDoneReason('s', [], git, () => false)).toMatch(/Fix the thing/);
    expect(slugDoneReason('s', [], git, (p) => p === 'ideas/brainstorm/s.md')).toBeUndefined();
    expect(directCommitDone('s', () => 'b1 File follow-ups (s)\n', () => false)).toBeUndefined();
  });

  it('queuedDoneReason: a done file on another unmerged branch is done, with an untracked brainstorm draft present; own branch is ignored', () => {
    const repo = join(root, 'q');
    mkdirSync(join(repo, 'ideas/done'), { recursive: true });
    const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8', timeout: 60_000 });
    g('init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'a.txt'), 'a');
    g('add', '-A'); g('commit', '-qm', 'init');
    g('checkout', '-qb', 'builder-1');
    writeFileSync(join(repo, 'ideas/done/s.md'), '# s');
    g('add', '-A'); g('commit', '-qm', 'done (s)');
    g('checkout', '-q', 'main');
    mkdirSync(join(repo, 'ideas/brainstorm'), { recursive: true });
    writeFileSync(join(repo, 'ideas/brainstorm/s.md'), 'TODO');
    const git = (a: string[], input?: string, binary?: boolean): string =>
      execFileSync('git', ['-C', repo, ...a], { encoding: binary ? 'latin1' : 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'ignore'], timeout: 60_000 });
    expect(queuedDoneReason('s', 'builder-2', git)).toMatch(/builder-1/);
    expect(queuedDoneReason('s', 'builder-1', git)).toBeUndefined();
    expect(queuedDoneReason('other', 'builder-2', git)).toBeUndefined();
  });

});

describe('battery floor', () => {
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const run = (cwd: string, batt: string, args: string[]) => spawnSync(tsx, [script, ...args], { cwd, encoding: 'utf8', timeout: 120_000, env: { ...process.env, TTE_POOL_BATTERY: batt } });
  it('verdict is low at or under the floor, ok above, and never low when unreadable', () => {
    expect(batteryVerdict(BATTERY_FLOOR_PCT).low).toBe(true);
    expect(batteryVerdict(BATTERY_FLOOR_PCT + 1).low).toBe(false);
    expect(batteryVerdict(undefined).low).toBe(false);
    expect(batteryPct({ TTE_POOL_BATTERY: '20' })).toBe(20);
    expect(batteryPct({ TTE_POOL_BATTERY: 'x' }, 'darwin')).toBeUndefined();
    expect(batteryPct({}, 'linux')).toBeUndefined();
    expect(parseBatteryPct("Now drawing from 'AC Power'\n -InternalBattery-0 (id=1)\t19%; charging")).toBe(19);
    expect(parseBatteryPct('No batteries available')).toBeUndefined();
  });
  it('--claim exits 18 at 20% without claiming, proceeds at 21%; unreadable does not block', () => {
    spawnSync('git', ['init', '-q'], { cwd: root, timeout: 60_000 });
    mkdirSync(join(root, '.claude'), { recursive: true });
    writeFileSync(join(root, '.claude/agent-pool.on'), '');
    expect(run(root, '20', ['--battery']).status).toBe(EXIT_BATTERY_LOW);
    expect(run(root, '21', ['--battery']).status).toBe(0);
    expect(run(root, 'n/a', ['--battery']).status).toBe(0);
    const low = run(root, '20', ['some-slug', '--claim']);
    expect(low.status).toBe(EXIT_BATTERY_LOW);
    expect(low.stdout).toMatch(/battery low: 20%/);
    expect(run(root, '21', ['some-slug', '--claim']).status).not.toBe(EXIT_BATTERY_LOW);
  });
});

describe('NOT PUSHED sim hold lifts on a green PC gate newer than origin/main', () => {
  const NP = 'NOT PUSHED: x';
  const fake = (o: { inMain: boolean; inOrigin: boolean; count: number }) => (a: string[]): string => {
    if (a[0] === 'merge-base') { if (!(a[3] === 'main' ? o.inMain : o.inOrigin)) throw new Error('no'); return ''; }
    return `${String(o.count)}\n`;
  };
  it('lifts only when green is on main, not on origin, and within 30 commits', () => {
    const sha = 'abcdef1234';
    expect(greenGateLiftsNotPushed(sha, fake({ inMain: true, inOrigin: false, count: 30 }))).toBe(true);
    expect(greenGateLiftsNotPushed(sha, fake({ inMain: true, inOrigin: false, count: 31 }))).toBe(false);
    expect(greenGateLiftsNotPushed(sha, fake({ inMain: true, inOrigin: true, count: 1 }))).toBe(false);
    expect(greenGateLiftsNotPushed(sha, fake({ inMain: false, inOrigin: false, count: 1 }))).toBe(false);
    expect(greenGateLiftsNotPushed(null, fake({ inMain: true, inOrigin: false, count: 1 }))).toBe(false);
  });
  it('simHoldFor: only the explicit hold holds; a NOT PUSHED night never does (owner 2026-12-17)', () => {
    expect(simHoldFor(false, NP, false)).toBe(false);
    expect(simHoldFor(false, NP, true)).toBe(false);
    expect(simHoldFor(true, NP, true)).toBe(true);
    expect(simHoldFor(false, 'pushed', false)).toBe(false);
  });

  it('pacingVerdict low load: 30 s gap, 5 other claims allowed, 6th refused; high load unchanged', () => {
    const claimsAt = (...ts: number[]): Map<string, import('../../tools/ci/pool-check').Claim> => new Map(ts.map((t, i) => [`slug:s${String(i)}`, { key: `slug:s${String(i)}`, slug: `s${String(i)}`, worktree: 'w', since: T0 + t }]));
    const low = PACING_LOW_LOAD - 1;
    const g = PACING_GAP_LOW_LOAD_MS;
    expect(pacingVerdict('n', claimsAt(0), T0 + g - 1, low).code).toBe(EXIT_PACING);
    expect(pacingVerdict('n', claimsAt(0), T0 + g, low).code).toBe(0);
    const spread = (n: number): number[] => Array.from({ length: n }, (_, i) => i * g);
    const now = T0 + 5 * g + g;
    expect(pacingVerdict('n', claimsAt(...spread(PACING_MAX_IN_WINDOW_LOW_LOAD - 1)), now, low).code).toBe(0);
    expect(pacingVerdict('n', claimsAt(...spread(PACING_MAX_IN_WINDOW_LOW_LOAD)), now, low).code).toBe(EXIT_PACING);
    // load at or above the threshold, or unknown, keeps the strict rule
    expect(pacingVerdict('n', claimsAt(0), T0 + g, PACING_LOW_LOAD).code).toBe(EXIT_PACING);
    expect(pacingVerdict('n', claimsAt(0, 5 * 60_000), T0 + 9 * 60_000, PACING_LOW_LOAD + 5).code).toBe(EXIT_PACING);
    expect(pacingVerdict('n', claimsAt(0), T0 + g).code).toBe(EXIT_PACING);
  });

  it('pacingVerdict: refuses within 5 min of another claim and a third claim inside 10 min; own slug exempt', () => {
    const min = 60_000;
    const claimsAt = (...ts: number[]): Map<string, import('../../tools/ci/pool-check').Claim> => new Map(ts.map((t, i) => [`slug:s${String(i)}`, { key: `slug:s${String(i)}`, slug: `s${String(i)}`, worktree: 'w', since: T0 + t }]));
    expect(pacingVerdict('n', new Map(), T0).code).toBe(0);
    expect(pacingVerdict('n', claimsAt(0), T0 + min).code).toBe(EXIT_PACING);
    expect(pacingVerdict('n', claimsAt(0), T0 + 6 * min).code).toBe(0);
    expect(pacingVerdict('n', claimsAt(0, 5 * min), T0 + 9 * min).code).toBe(EXIT_PACING);
    expect(pacingVerdict('n', claimsAt(0, 5 * min), T0 + 11 * min).code).toBe(0);
    expect(pacingVerdict('s0', claimsAt(0), T0 + min).code).toBe(0);
    expect(pacingVerdict('n', new Map([['sim', { key: 'sim', slug: 'x', worktree: 'w', since: T0 }]]), T0 + min).code).toBe(0);
  });

  it('pacingVerdict: re-claims of an already-claimed slug return 0 at once even in a burst; a fresh 6th slug is still refused', () => {
    const claimsAt = (...ts: number[]): Map<string, import('../../tools/ci/pool-check').Claim> => new Map(ts.map((t, i) => [`slug:s${String(i)}`, { key: `slug:s${String(i)}`, slug: `s${String(i)}`, worktree: 'w', since: T0 + t }]));
    const low = PACING_LOW_LOAD - 1;
    const five = claimsAt(0, 1000, 2000, 3000, 4000, 5000);
    for (const dt of [6000, 7000, 8000]) expect(pacingVerdict('s5', five, T0 + dt, low).code).toBe(0);
    expect(pacingVerdict('s5', five, T0 + 8000).code).toBe(0);
    expect(pacingVerdict('fresh', five, T0 + 8000, low).code).toBe(EXIT_PACING);
    expect(pacingVerdict('s0', five, T0 + 11 * 60_000, low).code).toBe(0);
  });
});
