import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BATTERY_FLOOR_PCT, EXIT_BATTERY_LOW, batteryPct, batteryVerdict, parseBatteryPct } from '../../tools/ci/pool-battery';
import { hasOpenSlice, slicesFinished, REASON_SLICES_DONE, REASON_STATUS_DONE, blockerLines, classifyIdea, greenGateLiftsNotPushed, simHoldFor } from '../../tools/ci/pool-check-next';
import {
  brainstormCandidates, mergedUnmoved, slugDoneReason, readyDoneReason, directCommitDone, queuedDoneReason, classedCandidates, CLAIM_STALE_MS, doneReason, shippedReason, nextOutput, EXIT_DONE, ownBranchDone, EXIT_NO_IDEA, EXIT_SIM_BLOCKED, ideaGate, firstReader, ideaFiles, isSimBlocked, EXIT_SHARED_BUSY, EXIT_SIM_BUSY, EXIT_SIM_NO_LIE, EXIT_GATED, splitShipped, hidePcBound, needsPc, simNoViolations, isSimBrief, lockVerdict, pacingVerdict, EXIT_PACING, PACING_GAP_LOW_LOAD_MS, PACING_MAX_IN_WINDOW_LOW_LOAD, PACING_LOW_LOAD, parseArgs, readClaims, readBriefFiles, overlapHolders, filesOverlap, EXIT_FILES_OVERLAP, releaseClaims, writeClaims,
  type Brief,
} from '../../tools/ci/pool-check';
import { inferSim } from '../../tools/ci/pool-check-sim';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'pool-check-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const T0 = 1_000_000_000;
const brief = (slug: string, o: Partial<Brief> = {}): Brief => ({ slug, files: [], shared: [], sim: false, ...o });

describe('pool-check', () => {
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
    const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
    g('init', '-q', '-b', 'main');
    writeFileSync(join(repo, 'ideas/brainstorm/s.md'), '# Something else\nopen work');
    writeFileSync(join(repo, 'ideas/in-progress/t.md'), '# Other\nopen work');
    g('add', '-A'); g('commit', '-qm', 'init');
    g('commit', '-q', '--allow-empty', '-m', 'Merge Merge part one (s)');
    g('commit', '-q', '--allow-empty', '-m', 'Merge Merge part one (t)');
    const git = (a: string[]): string => g(...a);
    const has = (p: string): boolean => { try { execFileSync('git', ['-C', repo, 'cat-file', '-e', `HEAD:${p}`], { stdio: 'ignore' }); return true; } catch { return false; } };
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
    const g = (...a: string[]): string => execFileSync('git', ['-C', repo, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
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
      execFileSync('git', ['-C', repo, ...a], { encoding: binary ? 'latin1' : 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'ignore'] });
    expect(queuedDoneReason('s', 'builder-2', git)).toMatch(/builder-1/);
    expect(queuedDoneReason('s', 'builder-1', git)).toBeUndefined();
    expect(queuedDoneReason('other', 'builder-2', git)).toBeUndefined();
  });

  it('mergedUnmoved: flags an implementing merge for a slug whose idea is still in brainstorm', () => {
    const git = (log: string) => (a: string[]) => (a.includes('--grep=s') ? log : '');
    expect(mergedUnmoved('s', '# t', git('abc Merge Merge thing (s)\n'))).toMatch(/Merge Merge thing/);
    expect(mergedUnmoved('s', '# t', git('abc Merge File follow-ups (s)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '# t', git('abc Merge x about s (other)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '## Progress\n- OPEN slice: a\n', git('abc Merge audit (s)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '# t', git(''))).toBeUndefined();
  });

  it('mergedUnmoved: an OPEN slice bullet with a letter, no colon, or under a Follow-up slices heading keeps the idea open', () => {
    const git = (a: string[]) => (a.includes('--grep=s') ? 'abc Merge audit (s)\n' : '');
    expect(mergedUnmoved('s', '## Progress\n- OPEN slice B (sim yes, held): x\n', git)).toBeUndefined();
    expect(mergedUnmoved('s', '## Follow-up slices\n- OPEN slice A (sim no): x\n', git)).toBeUndefined();
    expect(mergedUnmoved('s', '## Progress\n- DONE slice A\n', git)).toMatch(/Merge audit/);
  });

  it('hasOpenSlice: only a bullet starting with OPEN slice counts', () => {
    expect(hasOpenSlice('- OPEN slice B (sim yes): x')).toBe(true);
    expect(hasOpenSlice('- OPEN slices remain')).toBe(false);
    expect(hasOpenSlice('- **OPEN slice**: x')).toBe(false);
    expect(hasOpenSlice('- the OPEN slice is done')).toBe(false);
    expect(hasOpenSlice('- open slice: x')).toBe(false);
  });

  it('slicesFinished: a Progress DONE bullet plus an OPEN slice with a letter is not finished', () => {
    expect(slicesFinished('## Progress\n- DONE slice: a\n')).toBe(true);
    expect(slicesFinished('## Progress\n- DONE slice: a\n- OPEN slice B (sim yes): b\n')).toBe(false);
    expect(slicesFinished('## Progress\n- DONE slice: a\n## Follow-up slices\n- OPEN slice B (sim yes): b\n')).toBe(false);
  });

  it('readyDoneReason: a merged slug whose idea is still in brainstorm is done for the ready.md path (leak cause)', () => {
    const git = (a: string[]) => (a.includes('--grep=s') ? 'abc Merge Merge thing (s)\n' : '');
    const inBrainstorm = (p: string) => p === 'ideas/brainstorm/s.md';
    const read = (rel: string) => (rel === 'ideas/brainstorm/s.md' ? '# t' : undefined);
    // doneReason alone (the pre-fix ready.md check) says launchable: the idea file still sits in brainstorm.
    expect(doneReason('s', [], git, inBrainstorm, read)).toBeUndefined();
    expect(readyDoneReason('s', [], git, inBrainstorm, read)).toMatch(/Merge Merge thing/);
    expect(readyDoneReason('s', [], () => '', inBrainstorm, read)).toBeUndefined();
  });

  it('doneReason: done file, Merge subject, probe symbol, else undefined', () => {
    const none = () => '';
    expect(doneReason('s', [], none, (p) => p === 'ideas/done/s.md')).toMatch(/done file/);
    expect(doneReason('s', [], () => 'abc Merge x (s)\n', () => false)).toMatch(/merge on main/);
    expect(doneReason('s', [], () => 'abc add s\n', () => false)).toBeUndefined();
    // a merge subject that merely mentions the slug is not done evidence
    expect(doneReason('s', [], () => 'abc Merge fix s thing (other)\n', () => false)).toBeUndefined();
    const g = (a: string[]) => (a.includes('-S') && a.includes('camZoom') ? 'abc x' : '');
    expect(doneReason('s', ['camZoom'], g, () => false)).toMatch(/probe/);
    expect(EXIT_DONE).toBe(10);
  });

  it('ownBranchDone: a done file only on the caller branch still lets --claim record the claim', () => {
    const own = (r: string) => (r === 'ideas/done/s.md' ? 'x' : undefined);
    expect(ownBranchDone('s', () => undefined, own)).toBe(true);
    expect(ownBranchDone('s', (r) => (r === 'ideas/done/s.md' ? 'x' : undefined), own)).toBe(false);
    expect(ownBranchDone('s', () => undefined, () => undefined)).toBe(false);
  });

  it('--next with empty ready.md lists launchable brainstorm ideas, skipping claimed; none when nothing', () => {
    const top = join(root, 'repo');
    mkdirSync(join(top, 'ideas/brainstorm'), { recursive: true });
    for (const s of ['free-one', 'held-one']) writeFileSync(join(top, 'ideas/brainstorm', `${s}.md`), `# ${s}\n\nsmall idea\n`);
    writeClaims(root, brief('held-one', { shared: ['package.json'] }), '/w1', T0);
    const cands = brainstormCandidates(top, readClaims(root, T0), false);
    expect(cands).toEqual(['free-one']);
    expect(nextOutput(undefined, cands)).toBe('candidate free-one');
    expect(nextOutput('ready-slug', cands)).toBe('ready-slug');
    writeClaims(root, brief('free-one', { shared: ['docs/REPO-MAP.md'] }), '/w2', T0);
    const none = brainstormCandidates(top, readClaims(root, T0), false);
    expect(none).toEqual([]);
    expect(nextOutput(undefined, none)).toBe('none');
  });

  it('--next hides PC-bound candidates when the injected probe says busy/down, not when up or unknown', () => {
    const text: Record<string, string> = { a: 'run pnpm e2e -- spec', b: 'take a real-game screenshot', c: 'pure tools change' };
    const cands = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }];
    const t = (s: string): string => text[s] ?? '';
    expect(needsPc(text['a'] ?? '')).toBe(true);
    expect(hidePcBound(cands, 'busy', t)).toEqual({ shown: [{ slug: 'c' }], hidden: 2 });
    expect(hidePcBound(cands, 'down', t).hidden).toBe(2);
    expect(hidePcBound(cands, 'up', t)).toEqual({ shown: cands, hidden: 0 });
    expect(hidePcBound(cands, undefined, t).hidden).toBe(0);
  });

  it('--next skips done/ghost/sim-blocked candidates and tags classes; exit 10 says findings-only vs shipped', () => {
    const top = join(root, 'repo2');
    mkdirSync(join(top, 'ideas/brainstorm'), { recursive: true });
    const w = (s: string, t: string): void => { writeFileSync(join(top, "ideas/brainstorm", `${s}.md`), t); };
    w('merged-one', '# m\nsmall\n'); w('simmy', '# s\nbumps SIM_VERSION\n'); w('arty', '# a\nnew sprite pass\n');
    w('epicy', '# e\nan epic theme\n'); w('plain', '# p\nfix a typo\n'); w('blocked', '# b\n\n## Sim-blocked\nyes\n');
    const skip = (s: string) => doneReason(s, [], () => (s === 'merged-one' ? 'abc Merge x (merged-one)\n' : ''), () => false) !== undefined;
    const out = classedCandidates(top, new Map(), false, skip);
    expect(out.map((c) => `${c.slug}:${c.cls}`)).toEqual(['arty:art', 'blocked:sim', 'epicy:epic', 'plain:small', 'simmy:sim']);
    expect(nextOutput(undefined, out)).toContain('candidate simmy [sim]');
    const g = () => 'abc Merge x (s)\n';
    expect(doneReason('s', [], g, (p) => p === 'ideas/brainstorm/s.md')).toBeUndefined();
    expect(doneReason('s', [], g, (p) => p === 'ideas/brainstorm/s.md' || p === 'ideas/done/s.md')).toMatch(/done file/);
    expect(doneReason('s', [], g, () => false)).toMatch(/\(shipped\)/);
  });

  it('evidence/slice merges naming an open brainstorm idea stay not-done', () => {
    const here = (p: string): boolean => p === 'ideas/brainstorm/chat-lobby.md';
    expect(doneReason('chat-lobby', [], () => 'abc Merge chat-lobby evidence note (chat-lobby)\n', here)).toBeUndefined();
    const b = (p: string): boolean => p === 'ideas/brainstorm/support-bench-hud.md';
    expect(doneReason('support-bench-hud', [], () => 'abc Merge bench support event adapter (support-bench-hud)\n', b)).toBeUndefined();
  });

  it('status: done front matter under brainstorm or in-progress counts as done (stale location)', () => {
    const rd = (d: string) => (rel: string): string | undefined => (rel === `${d}/s.md` ? '---\nstatus: done\n---\n# s\n' : undefined);
    const bs = (p: string): boolean => p === 'ideas/brainstorm/s.md';
    expect(doneReason('s', [], () => '', bs, rd('ideas/brainstorm'))).toMatch(/stale location, move to ideas\/done/);
    expect(doneReason('s', [], () => '', () => false, rd('ideas/in-progress'))).toMatch(/stale location/);
    expect(doneReason('s', [], () => '', bs, () => '---\nstatus: open\n---\n')).toBeUndefined();
    expect(doneReason('s', [], () => '', bs, () => '# s\nstatus: done in body\n')).toBeUndefined();
    expect(doneReason('s', [], () => '', bs)).toBeUndefined();
  });

  it('a filing merge does not count as shipping the slug (doneReason and shippedReason)', () => {
    const f = () => 'abc1234 Merge Merge follow-up filing 7 (s)\ndef5678 File idea s\n';
    expect(doneReason('s', [], f, () => false)).toBeUndefined();
    expect(shippedReason('s', '---\nstatus: idea\n---\n# t\n', ['Merge Merge follow-up filing 7 (s)', 'File s'])).toBeUndefined();
    expect(doneReason('s', [], () => 'abc Merge Merge real thing (s)\n', () => false)).toMatch(/\(shipped\)/);
    expect(shippedReason('s', '# t\n', ['Merge Merge real thing (s)'])).toMatch(/merged/);
  });

  it('a "Merge Idea: <slug>" filing merge does not count as done or shipped', () => {
    const f = () => 'abc1234 Merge Idea: s\n';
    expect(doneReason('s', [], f, () => false)).toBeUndefined();
    expect(shippedReason('s', '---\nstatus: idea\n---\n# t\n', ['Merge Idea: s'])).toBeUndefined();
  });

  it('parseArgs treats --shared none as no shared files', () => {
    expect(parseArgs(['s', '--shared', 'none'])?.brief.shared).toEqual([]);
    expect(parseArgs(['s', '--shared', 'None,a'])?.brief.shared).toEqual(['a']);
  });
  it('parseArgs', () => {
    const p = parseArgs(['s', '--files', 'a,b', '--sim', 'yes', '--claim']);
    expect(p?.brief).toEqual({ slug: 's', files: ['a', 'b'], shared: [], sim: true });
    expect(p?.claim).toBe(true);
    expect(parseArgs([])).toBeUndefined();
  });

  it('--next tags a Sim-blocked idea [sim] (fixture text)', () => {
    expect(classifyIdea('---\nstatus: idea\n---\n# x\n\nSim-blocked: yes\n')).toBe('sim');
    expect(classifyIdea('# x\n\nSim-blocked: no\n')).toBe('small');
  });

  it('--next honours front matter `sim: no` over a "src/core" mention, and `sim: yes` forces sim', () => {
    const fm = (sim: string): string => `---\nstatus: idea\nadded: 2026-11-29\n${sim}\n---\n# x\n\nNo src/core, no golden.\n`;
    expect(classifyIdea(fm('sim: no | size: S | blocked-by: none'))).toBe('small');
    expect(classifyIdea(fm('sim: no'))).toBe('small');
    expect(classifyIdea(fm('sim: yes | size: S'))).toBe('sim');
    expect(classifyIdea('# x\n\nTouches src/core.\n')).toBe('sim');
    expect(classifyIdea('# x\n\nThe state of the art in CI; art direction notes.\n')).toBe('small');
    expect(classifyIdea('---\nart: yes\n---\n# x\n')).toBe('art');
    expect(classifyIdea('# x\n\nNew sprite pass.\n')).toBe('art');
  });

  it('--sim no --claim refuses sim paths with exit 16; plain --claim parse is unchanged', () => {
    expect(EXIT_SIM_NO_LIE).toBe(16);
    expect(parseArgs(['s', '--sim', 'no', '--files', 'src/core/a.ts'])?.simNo).toBe(true);
    expect(parseArgs(['s', '--files', 'src/core/a.ts'])?.simNo).toBe(false);
    expect(simNoViolations({ files: ['./src/core/a.ts', 'tools/ci/x.ts', 'tests/fixtures/replays/g.json'] })).toEqual(['./src/core/a.ts', 'tests/fixtures/replays/g.json']);
    expect(simNoViolations({ files: ['tools/ci/x.ts'] })).toEqual([]);
  });

  it('claim on a gated slug gets exit 17 and a gated reason, not done (10)', () => {
    expect(EXIT_GATED).toBe(17);
    const r = shippedReason('g', '---\nstatus: idea\n---\n# g\n\nSoak: 3 days\n', []);
    expect(splitShipped(r)).toEqual({ gated: r });
    expect(splitShipped('merged: Merge x (g)')).toEqual({ done: 'merged: Merge x (g)' });
    expect(splitShipped(undefined)).toEqual({});
  });
  it('claim gate: missing idea file gives 13; sim-blocked idea under hold gives 14; otherwise allowed', () => {
    const files: Record<string, string> = {
      'ideas/brainstorm/a.md': '# a\n\n## Sim-blocked\nyes\n',
      'ideas/in-progress/b.md': '# b\n\n## Sim-blocked\nno\n',
    };
    const read = (p: string) => files[p];
    expect(ideaGate('ghost', false, false, read)?.code).toBe(EXIT_NO_IDEA);
    expect(ideaGate('a', false, true, read)?.code).toBe(EXIT_SIM_BLOCKED);
    expect(ideaGate('a', false, false, read)?.code).toBe(EXIT_SIM_BLOCKED); // --sim no on a Sim-blocked idea is refused even without a hold
    expect(ideaGate('a', true, false, read)).toBeUndefined();
    expect(ideaGate('b', false, true, read)).toBeUndefined();
    expect(ideaGate('b', true, true, read)?.code).toBe(EXIT_SIM_BLOCKED);
    expect(isSimBlocked('Sim-blocked: yes')).toBe(true);
    expect(isSimBlocked('## Sim-blocked\nno')).toBe(false);
  });
});

describe('shippedReason', () => {
  const text = '---\nstatus: idea\n---\n\n# Cpu-slot dedupe for gate:fast\n\nbody\n';
  it('rejects an idea whose title equals a shipped commit subject, even under another WP id', () => {
    expect(shippedReason('gate-fast-dedupe', text, ['Merge Merge Cpu-slot dedupe for gate:fast (other-wp)'])).toMatch(/matches idea title/);
    expect(shippedReason('gate-fast-dedupe', text, ['Cpu-slot dedupe for gate:fast'])).toMatch(/matches idea title/);
  });
  it('rejects done status and slug merges; passes an unrelated idea', () => {
    expect(shippedReason('x', 'status: done\n# T', [])).toMatch(/done/);
    expect(shippedReason('x', text, ['Merge Merge y (x)'])).toMatch(/merged/);
    expect(shippedReason('x', text, ['Something else'])).toBeUndefined();
  });
});

describe('pool:check --next blockers', () => {
  const ctx = { isDone: (s: string) => s === 'old', running: new Set(['busy']), simHold: true };
  const idea = (slug: string, text = ''): { slug: string; text: string } => ({ slug, text });
  it('names the blocker of each unlaunchable idea and omits launchable ones', () => {
    expect(blockerLines([
      idea('old'), idea('busy'), idea('roster24-x'), idea('itch-pack'), idea('simy', 'touches src/core'),
      idea('api', 'needs the backend session'), idea('free', 'sim: no\nplain'),
    ], ctx)).toEqual([
      'blocked api: backend', 'blocked busy: running', 'blocked itch-pack: itch', 'blocked old: done',
      'blocked roster24-x: owner', 'blocked simy: sim-held',
    ]);
  });
  it('a running idea names the claimant worktree, not its own slug', () => {
    const claimants = new Map([['busy', 'agent-abc123']]);
    expect(blockerLines([idea('busy')], { ...ctx, claimants })).toEqual(['blocked busy: running, claimed by agent-abc123']);
  });
  it('caps long lists', () => {
    const many = Array.from({ length: 5 }, (_, i) => idea(`roster24-${String(i)}`));
    expect(blockerLines(many, ctx, 2)).toHaveLength(3);
  });
});

describe('battery floor', () => {
  const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
  const script = join(process.cwd(), 'tools/ci/pool-check.ts');
  const run = (cwd: string, batt: string, args: string[]) => spawnSync(tsx, [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, TTE_POOL_BATTERY: batt } });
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
    spawnSync('git', ['init', '-q'], { cwd: root });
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
  it('simHoldFor: explicit hold always wins, NOT PUSHED only when not lifted', () => {
    expect(simHoldFor(false, NP, false)).toBe(true);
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
});

describe('pool-check sim inference', () => {
  it('explicit front matter wins, sim words give yes, vague words unknown, else no', () => {
    expect(inferSim('---\nsim: no\n---\ntouches src/core')).toBe('no');
    expect(inferSim('---\nsim: yes\n---\ndocs only')).toBe('yes');
    expect(inferSim('Bump SIM_VERSION and re-record goldens')).toBe('yes');
    expect(inferSim('Retune the ability data for Fiara')).toBe('yes');
    expect(inferSim('Improve the menu button layout')).toBe('no');
    expect(inferSim('Maybe the balance feels off in 3v3')).toBe('unknown');
  });
  it('classedCandidates tags sim=no for a plain idea (was unknown)', () => {
    mkdirSync(join(root, 'ideas/brainstorm'), { recursive: true });
    writeFileSync(join(root, 'ideas/brainstorm/plain.md'), '---\nstatus: idea\n---\n# Plain\n\nTweak the menu css.\n');
    expect(classedCandidates(root, new Map(), false).find((c) => c.slug === 'plain')?.sim).toBe('no');
  });
});
