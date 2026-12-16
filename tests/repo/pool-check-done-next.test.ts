
import {
  mkdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  afterEach, beforeEach, describe, expect, it,
} from 'vitest';

import {
  hasOpenSlice, slicesFinished, blockerLines, classifyIdea,
} from '../../tools/ci/pool-check-next';
import {
  brainstormCandidates, mergedUnmoved, readyDoneReason, classedCandidates, doneReason, shippedReason, nextOutput, EXIT_DONE, ownBranchDone, EXIT_NO_IDEA, EXIT_SIM_BLOCKED, ideaGate, isSimBlocked, EXIT_SIM_NO_LIE, EXIT_GATED, splitShipped, hidePcBound, needsPc, simNoViolations, parseArgs, readClaims, writeClaims, type Brief,
} from '../../tools/ci/pool-check';
import { scratchDir } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

let root: string;
beforeEach(() => { root = scratchDir('pool-check-'); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const T0 = 1_000_000_000;
const brief = (slug: string, o: Partial<Brief> = {}): Brief => ({ slug, files: [], shared: [], sim: false, ...o });

describe('pool-check done and next', () => {
  it('mergedUnmoved: flags an implementing merge for a slug whose idea is still in brainstorm', () => {
    const git = (log: string) => (a: string[]) => (a.includes('--grep=s') ? log : '');
    expect(mergedUnmoved('s', '# t', git('abc Merge Merge thing (s)\n'))).toMatch(/Merge Merge thing/);
    expect(mergedUnmoved('s', '# t', git('abc Merge File follow-ups (s)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '# t', git('abc Merge x about s (other)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '## Progress\n- OPEN slice: a\n', git('abc Merge audit (s)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '# t', git(''))).toBeUndefined();
  });

  it('mergedUnmoved: a plain (non-Merge) commit ending (<slug>) counts as shipped; filing subjects do not (idea-ships-as-done-guard)', () => {
    const git = (log: string) => (a: string[]) => (a.includes('--grep=s') ? log : '');
    expect(mergedUnmoved('s', '# t', git('abc Share one parser (s)\n'))).toMatch(/Share one parser/);
    expect(mergedUnmoved('s', '# t', git('abc File follow-ups (s)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '# t', git('abc Add idea thing (s)\n'))).toBeUndefined();
    expect(mergedUnmoved('s', '# t', git('abc Share one parser (other)\n'))).toBeUndefined();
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
