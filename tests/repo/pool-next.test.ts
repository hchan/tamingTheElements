import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseReady } from '../../tools/ci/coord-state';
import { classedCandidates, nextOutput, doneReason, EXIT_DONE, lockVerdict, readClaims, writeClaims, type Brief } from '../../tools/ci/pool-check';
import { orderNextLines, hasDoneTwin, blockerKind, allFilesTouchedSince, appendPoolLog, ideaFiles, DRY_THRESHOLD, dryReport, finishedReason, gatedReason, blockerLines, hiddenLine, hasBlockedBy, hasSimYes, isGatedFinish, launchableIdeas, parseLogArgs, partitionNext, progressStop, pickNext, hasOwnOpenIdea, poolReport, readPoolLog, simHoldActive } from '../../tools/ci/pool-check-next';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

let root: string;
beforeEach(() => { root = mkdtempSync(join(scratchRoot(), 'pool-next-')); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const T0 = 1_000_000_000;
const READY = [
  '- claimed | size:S | files:a | shared:package.json | sim:no | probe:',
  '- finished | size:S | files:b | shared: | sim:no | probe:',
  '- free | size:M | files:c | shared: | sim:no | probe:',
].join('\n');

describe('pool:check --next', () => {
  const claims = () => { writeClaims(root, { slug: 'other', files: [], shared: ['package.json'], sim: false }, '/w', T0); return readClaims(root, T0); };
  const verdict = (c: ReturnType<typeof claims>) => (r: { slug: string; files: string[]; shared: string[]; sim: boolean; probe: string[] }) => {
    const b: Brief = { slug: r.slug, files: r.files, shared: r.shared, sim: r.sim };
    return doneReason(r.slug, r.probe, () => '', (p) => p === 'ideas/done/finished.md') ? EXIT_DONE : lockVerdict(b, c).code;
  };

  it('skips claimed and done entries, returns the first free one', () => {
    expect(pickNext(parseReady(READY), verdict(claims()))?.slug).toBe('free');
  });
  it('returns undefined for an empty or fully blocked list', () => {
    expect(pickNext([], () => 0)).toBeUndefined();
    expect(pickNext(parseReady(READY), () => 11)).toBeUndefined();
  });
});

describe('--next needs a real open idea file', () => {
  const files = (...xs: string[]) => (p: string) => xs.includes(p);
  it('accepts a slug with its own brainstorm or in-progress file', () => {
    expect(hasOwnOpenIdea('a', files('ideas/brainstorm/a.md'))).toBe(true);
    expect(hasOwnOpenIdea('a', files('ideas/in-progress/a.md'))).toBe(true);
  });
  it('rejects a slug that only appears in text (no file of its own)', () => {
    expect(hasOwnOpenIdea('resolve-e2e-connection-holding-front', files('ideas/brainstorm/other.md'))).toBe(false);
  });
  it('rejects a slug whose idea is in done/, even with a stale brainstorm copy', () => {
    expect(hasOwnOpenIdea('a', files('ideas/done/a.md'))).toBe(false);
    expect(hasOwnOpenIdea('a', files('ideas/done/a.md', 'ideas/brainstorm/a.md'))).toBe(false);
  });
  it('pickNext with that verdict skips the ghost slug', () => {
    const rows = parseReady(['- ghost | size:S | files:a | shared: | sim:no | probe:', '- real | size:S | files:b | shared: | sim:no | probe:'].join('\n'));
    const ex = files('ideas/brainstorm/real.md');
    expect(pickNext(rows, (r) => (hasOwnOpenIdea(r.slug, ex) ? 0 : EXIT_DONE))?.slug).toBe('real');
  });
});

describe('done twins', () => {
  it('matches the same slug or a whole-segment prefix variant, not unrelated slugs', () => {
    const done = new Set(['verify-arcade-pan-scrollx', 'a-b']);
    expect(hasDoneTwin('verify-arcade-pan-scrollx-minus-320', done)).toBe(true);
    expect(hasDoneTwin('a-b', done)).toBe(true);
    expect(hasDoneTwin('a-b-c', done)).toBe(false);
    expect(hasDoneTwin('verify-arcade-pan-scroll', done)).toBe(false);
  });
  it('classedCandidates hides a brainstorm idea whose done twin exists', () => {
    for (const d of ['brainstorm', 'done']) mkdirSync(join(root, 'ideas', d), { recursive: true });
    writeFileSync(join(root, 'ideas/brainstorm/fix-the-thing-minus-1.md'), '# x\n');
    writeFileSync(join(root, 'ideas/brainstorm/other-idea.md'), '# y\n');
    writeFileSync(join(root, 'ideas/done/fix-the-thing.md'), '# x\n');
    expect(classedCandidates(root, new Map(), false).map((c) => c.slug)).toEqual(['other-idea']);
  });
});

describe('pool:check --next filtering', () => {
  const c = (slug: string, cls: 'sim' | 'art' | 'epic' | 'small') => ({ slug, cls });
  const all = [c('a', 'small'), c('b', 'sim'), c('d', 'art'), c('e', 'small'), c('f', 'sim')];
  it('hides done, sim (under hold) and art ideas and counts them by reason', () => {
    const p = partitionNext(all, (s) => s === 'e', true);
    expect(p.shown.map((x) => x.slug)).toEqual(['a']);
    expect(p.hidden).toEqual({ done: 1, gated: 0, 'sim-held': 2, archon: 0, gems: 0, art: 1, blocked: 0, 'sim-yes': 0, owner: 0, relay: 0, 'claude-only': 0 });
    expect(hiddenLine(p.hidden)).toBe('hidden 4: 1 done, 2 sim-held, 1 art');
  });
  it('hides Archon and gems ideas by slug, even when small', () => {
    const p = partitionNext([c('archon-bits', 'small'), c('gems-shop', 'small'), c('x-gem', 'small'), c('archonaut', 'small'), c('ok', 'small')], () => false, false);
    expect(p.shown.map((x) => x.slug)).toEqual(['archonaut', 'ok']);
    expect(p.hidden).toMatchObject({ archon: 1, gems: 2 });
    expect(hiddenLine(p.hidden)).toBe('hidden 3: 1 archon, 2 gems');
  });
  it('keeps sim ideas without a hold and prints hidden 0 when nothing is hidden', () => {
    const p = partitionNext([c('a', 'small'), c('b', 'sim')], () => false, false);
    expect(p.shown).toHaveLength(2);
    expect(hiddenLine(p.hidden)).toBe('hidden 0');
  });
});

describe('sim: yes and done-progress hiding', () => {
  const c = (slug: string) => ({ slug, cls: 'sim' as const });
  it('hasSimYes reads sim: yes lines, also inside a pipe line', () => {
    expect(hasSimYes('---\nsim: yes\n---\n# x')).toBe(true);
    expect(hasSimYes('---\nsize: S | Sim: yes\n---\n')).toBe(true);
    expect(hasSimYes('sim: no')).toBe(false);
    expect(hasSimYes('# x\nthe sim: yes is prose?')).toBe(false);
  });
  it('names the sim slot holder and the unblock count on the sim-yes part', () => {
    const p = partitionNext([c('a'), c('b'), c('d')], () => false, false, () => false, () => false, false, (s) => s !== 'a');
    expect(hiddenLine(p.hidden, 'holder-x')).toBe('hidden 2: 2 sim-yes (sim slot held by holder-x; 2 unblock when it frees)');
    expect(hiddenLine(p.hidden)).toBe('hidden 2: 2 sim-yes');
  });
  it('hides sim-yes ideas without a hold, but --all shows them', () => {
    const yes = (s: string) => s === 'b';
    const p = partitionNext([c('a'), c('b')], () => false, false, () => false, () => false, false, yes);
    expect(p.shown.map((x) => x.slug)).toEqual(['a']);
    expect(hiddenLine(p.hidden)).toBe('hidden 1: 1 sim-yes');
    expect(partitionNext([c('a'), c('b')], () => false, false, () => false, () => false, true, yes).shown).toHaveLength(2);
  });
  it('hides ideas whose Progress says done or view-only slice done', () => {
    const t = (n: string) => `---\nstatus: idea\n---\n# x\n## Progress\n- 2026-11-29 ${n}\n`;
    expect(finishedReason('x', t('done, merged'), [])).toContain('done');
    expect(finishedReason('x', t('view-only slice done'), [])).toContain('view-only');
    expect(finishedReason('x', t('undone work remains'), [])).toBeUndefined();
    expect(finishedReason('x', '# x\n## Progress\n- DONE slice: a\n- OPEN slice: b\n', [])).toBeUndefined();
  });
});

describe('merged-subject with open slices', () => {
  const subj = ['Merge Archon apocalypse audit (archon-apocalypse)'];
  it('ignores an audit merge while a slice is OPEN', () => {
    const t = '---\nstatus: idea\n---\n# a\n## Progress\n- DONE slice: audit\n- OPEN slice: view\n';
    expect(finishedReason('archon-apocalypse', t, subj)).toBeUndefined();
  });
  it('still reports merged when no slice is OPEN', () => {
    expect(finishedReason('archon-apocalypse', '# a\n', subj)).toContain('merged:');
  });
});

describe('blocked-by hiding', () => {
  it('hasBlockedBy reads front matter only', () => {
    expect(hasBlockedBy('---\nsim: no | size: S | blocked-by: none\n---\n# x')).toBe(false);
    expect(hasBlockedBy('---\nsim: no | size: S | blocked-by: backend\n---\n# x')).toBe(true);
    expect(hasBlockedBy('---\nblocked-by: owner\n---\n')).toBe(true);
    expect(hasBlockedBy('---\nstatus: idea\n---\nblocked-by: x')).toBe(false);
  });
  it('partitionNext hides relay/owner/art kinds unless showAll', () => {
    const c = (slug: string, kind: 'relay' | 'owner' | 'art' | 'sim' | 'none') => ({ slug, cls: 'small' as const, kind });
    const cands = [c('r', 'relay'), c('o', 'owner'), c('a', 'art'), c('s', 'sim'), c('n', 'none')];
    const p = partitionNext(cands, () => false, false);
    expect(p.shown.map((x) => x.slug)).toEqual(['s', 'n']);
    expect(hiddenLine(p.hidden)).toBe('hidden 3: 1 art, 1 owner, 1 relay');
    const showAll = partitionNext(cands, () => false, false, () => false, () => false, true);
    expect(hiddenLine(showAll.hidden)).toBe('hidden 3: 1 art, 1 owner, 1 relay');
    expect(partitionNext(cands, () => false, false, () => false, () => false, true).shown).toHaveLength(5);
  });
  it('partitionNext counts blocked in the hidden line', () => {
    const c = (slug: string) => ({ slug, cls: 'small' as const });
    const p = partitionNext([c('a'), c('b'), c('d')], () => false, false, () => false, (s) => s !== 'a');
    expect(p.shown.map((x) => x.slug)).toEqual(['a']);
    expect(hiddenLine(p.hidden)).toBe('hidden 2: 2 blocked');
  });
});

describe('pool:log and --report', () => {
  it('appends lines and reports the last 24 h only', () => {
    const e = (a: string[], ts: number) => parseLogArgs(a, ts) as NonNullable<ReturnType<typeof parseLogArgs>>;
    appendPoolLog(root, e(['a', '--tool-calls', '10', '--files', '2', '--outcome', 'merged'], T0));
    appendPoolLog(root, e(['b', '--tool-calls', '30', '--already-done', 'y', '--outcome', 'dup'], T0 + 1000));
    appendPoolLog(root, e(['c', '--tool-calls', '20', '--checks', 'gate:fast'], T0 + 2000));
    appendPoolLog(root, e(['old', '--tool-calls', '999'], T0 - 48 * 3600_000));
    const log = readPoolLog(root);
    expect(log).toHaveLength(4);
    expect(poolReport(log, T0 + 3000)).toEqual({ launches: 3, duplicates: 1, dupRate: 0.33, medianToolCalls: 20, medianFiles: 0 });
  });
  it('rejects bad args', () => {
    expect(parseLogArgs([], T0)).toBeUndefined();
    expect(parseLogArgs(['a', '--tool-calls', 'x'], T0)).toBeUndefined();
  });
});

describe('pool:check --ideas (running dry)', () => {
  const idea = (slug: string, status = 'idea') => ({ slug, text: `---\nstatus: ${status}\n---\n# x` });
  it('counts only unclaimed, untaken, unheld brainstorm ideas', () => {
    const bs = [idea('a'), idea('b'), idea('c'), idea('d', 'held'), idea('roster24-x'), idea('e')];
    expect(launchableIdeas(bs, new Set(['b']), new Set(['c']))).toEqual(['a', 'e']);
  });
  it('skips a done-dir slug and an idea whose front matter says status: done', () => {
    const bs = [idea('live'), idea('in-done-dir'), idea('stale-file', 'done')];
    expect(launchableIdeas(bs, new Set(['in-done-dir']), new Set())).toEqual(['live']);
  });
  it('drops plan-only ideas and ideas blocked on PC/GPU/art/backend', () => {
    const bs = [idea('a'), { slug: 'p', text: '---\nstatus: idea\n---\n# x\n## Plan\n1. do' }, { slug: 'g', text: '# x\nBlocked on the GPU PC queue' },
      { slug: 'b', text: '# x\nneeds the backend session' }, { slug: 'n', text: '# x\nthe plan below mentions nothing' }];
    expect(launchableIdeas(bs, new Set(), new Set())).toEqual(['a', 'n']);
  });
  it('drops sim-touching ideas only while a sim hold is on', () => {
    const bs = [idea('a'), { slug: 's', text: '# x\nbumps SIM_VERSION' }, { slug: 'c', text: '# x\nedit src/core/sim' }, { slug: 'g', text: '# x\nre-record golden' }];
    expect(launchableIdeas(bs, new Set(), new Set())).toEqual(['a', 's', 'c', 'g']);
    expect(launchableIdeas(bs, new Set(), new Set(), true)).toEqual(['a']);
  });
  it('skips ideas whose blocked-by starts with owner', () => {
    const bs = [idea('a'), { slug: 'o', text: '---\nstatus: idea\nblocked-by: owner approval\n---\n# x' }, { slug: 'k', text: '---\nblocked-by: art session\n---\n# x' }];
    expect(launchableIdeas(bs, new Set(), new Set())).toEqual(['a', 'k']);
  });
  it('simHoldActive reads the env or the marker file', () => {
    expect(simHoldActive(root, {})).toBe(false);
    expect(simHoldActive(root, { TTE_SIM_HOLD: '1' })).toBe(true);
    mkdirSync(join(root, '.claude'), { recursive: true });
    writeFileSync(join(root, '.claude', 'sim-hold.on'), '');
    expect(simHoldActive(root, {})).toBe(true);
  });
  it('prints RUNNING DRY only under the threshold', () => {
    expect(dryReport(4)).toEqual(['launchable ideas left: 4', expect.stringContaining('RUNNING DRY: file follow-ups')]);
    expect(dryReport(DRY_THRESHOLD)).toEqual([`launchable ideas left: ${String(DRY_THRESHOLD)}`]);
  });
});

describe('pool:check --next finished ideas', () => {
  const subjects = ['Merge Merge foo thing (foo-wp)', 'Merge findings (bar)', 'Fix baz (baz)'];
  it('flags status done and ideas named by a merge commit on main', () => {
    expect(finishedReason('x', '---\nstatus: done\n---\n', [])).toBe('idea file status done');
    expect(finishedReason('foo-wp', '---\nstatus: idea\n---\n', subjects)).toContain('Merge Merge foo thing');
    expect(finishedReason('baz', 'status: idea', subjects)).toBeUndefined();
    expect(finishedReason('new', 'status: idea', subjects)).toBeUndefined();
  });
  it('ignores idea-filing merges but counts real builder merges', () => {
    for (const f of ['Merge File x idea (x)', 'Merge Add idea x (x)', 'Merge Close x (x)']) {
      expect(finishedReason('x', 'status: idea', [f])).toBeUndefined();
    }
    expect(finishedReason('x', 'status: idea', ['Merge Do x (x)'])).toContain('Merge Do x');
  });
  it('lands finished ideas in the hidden done count', () => {
    const c = (slug: string) => ({ slug, cls: 'small' as const });
    const texts: Record<string, string> = { a: 'status: done', b: 'status: idea', 'foo-wp': 'status: idea' };
    const p = partitionNext([c('a'), c('b'), c('foo-wp')], (s) => finishedReason(s, texts[s] ?? '', subjects) !== undefined, false);
    expect(p.shown.map((x) => x.slug)).toEqual(['b']);
    expect(hiddenLine(p.hidden)).toBe('hidden 2: 2 done');
  });
  it('hides ideas whose Progress note says HARD STOP, blocked or already on main', () => {
    const t = (n: string) => `---\nstatus: idea\n---\n# x\n## Progress\n- 2026-11-29 ${n}\n`;
    expect(finishedReason('x', t('HARD STOP: nothing to do'), [])).toContain('HARD STOP');
    expect(finishedReason('x', t('blocked on claim'), [])).toContain('blocked');
    expect(finishedReason('x', t('Already on main at abc'), [])).toContain('Already on main');
    expect(finishedReason('x', t('started, gate green'), [])).toBeUndefined();
    expect(finishedReason('x', '# x\nit is blocked on nothing\n## Progress\n- ok\n## Later\n- blocked\n', [])).toBeUndefined();
    expect(progressStop('# x')).toBeUndefined();
  });
  it('ignores mid-line "blocked" in gap-audit Progress notes with OPEN slices', () => {
    const t = [
      '## Progress', '',
      '2026-11-29 read-only gap audit (sim hold on). every OPEN slice below is blocked on a sim slot except slice B.', '',
      '| Magic pool | missing | `archon-magic-resource.md` is `sim: yes`, blocked | sim |', '',
      '### Follow-up slices', '',
      '- OPEN slice A (sim yes): minion foundation. Shares the slot.',
      '- OPEN slice B (sim no, READY BRIEF): HUD readout.',
      '- OPEN slice C (sim yes, blocked on A and owner decision): AI rule.', '',
    ].join('\n');
    expect(progressStop(`# x\n${t}`)).toBeUndefined();
    expect(finishedReason('x', `---\nstatus: idea\n---\n# x\n${t}`, [])).toBeUndefined();
    expect(progressStop('# x\n## Progress\n- slice A is blocked while the hold is on\n')).toBeUndefined();
    expect(progressStop('# x\n## Progress\n- OPEN slice A\nBlocked: owner\n')).toContain('Blocked');
    expect(progressStop('# x\n## Progress\nBLOCKED - claim held\n')).toContain('BLOCKED');
  });
  it('hides ideas whose Progress has DONE slices and no OPEN slice', () => {
    const t = (p: string) => `---\nstatus: idea\n---\n# x\n## Progress\n${p}`;
    expect(finishedReason('x', t('- DONE slice: a\n- DONE slice: b\n'), [])).toContain('DONE');
    expect(finishedReason('x', t('- DONE slice: a\n- OPEN slice: b\n'), [])).toBeUndefined();
    expect(finishedReason('x', t('- OPEN slice: b\n'), [])).toBeUndefined();
    expect(finishedReason('x', '# x\n- DONE slice: a\n', [])).toBeUndefined();
  });
});

describe('--next hides ideas whose Files already changed on main', () => {
  const idea = (files: string) => `---\nstatus: idea\nadded: 2026-11-29\n---\n# x\n\nFiles: ${files}.\n`;
  const sh = (args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: root, encoding: 'utf8', timeout: 60_000 });
  const commit = (file: string, date: string) => {
    mkdirSync(join(root, 'tools'), { recursive: true });
    writeFileSync(join(root, file), `${date}\n`);
    sh(['add', file]);
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-m', file, '--date', `${date}T12:00:00`], { cwd: root, env: { ...process.env, GIT_COMMITTER_DATE: `${date}T12:00:00` }, timeout: 60_000 });
  };

  it('parses the Files line (backticks or commas)', () => {
    expect(ideaFiles(idea('`tools/a.ts`, `tests/b.test.ts`'))).toEqual(['tools/a.ts', 'tests/b.test.ts']);
    expect(ideaFiles(idea('tools/a.ts, docs/b.md'))).toEqual(['tools/a.ts', 'docs/b.md']);
    expect(ideaFiles('# x\nno files here')).toEqual([]);
  });
  it('requires every listed file to have a commit since the added date', () => {
    sh(['init', '-q', '-b', 'main']);
    commit('tools/a.ts', '2026-11-20');
    commit('tools/b.ts', '2026-11-29');
    const git = (a: string[]) => sh(a);
    expect(allFilesTouchedSince(['tools/b.ts'], '2026-11-29', git)).toBe(true);
    expect(allFilesTouchedSince(['tools/a.ts', 'tools/b.ts'], '2026-11-29', git)).toBe(false);
    expect(allFilesTouchedSince(['tools/a.ts', 'tools/b.ts'], '2026-11-01', git)).toBe(true);
    const fin = (t: string) => finishedReason('x', t, [], (files, since) => allFilesTouchedSince(files, since, git));
    expect(fin(idea('`tools/b.ts`'))).toContain('touched on main since 2026-11-29');
    expect(fin(idea('`tools/a.ts`, `tools/b.ts`'))).toBeUndefined();
    expect(finishedReason('x', idea('`tools/b.ts`'), [])).toBeUndefined();
  });
});

describe('--next hides gated ideas (soak, owner, PC install, verify-only)', () => {
  const idea = (body: string, progress = '') => `---\nstatus: idea\nadded: 2026-11-29\n---\n# x\n\n${body}\n${progress ? `\n## Progress\n${progress}\n` : ''}`;
  it('flags Blocked by / Owner-gated / Soak body lines', () => {
    expect(gatedReason(idea('Blocked by the PC install of gpu-job-server.'))).toContain('Blocked by');
    expect(gatedReason(idea('Owner-gated: yes'))).toContain('Owner-gated');
    expect(gatedReason(idea('**Soak:** 7 days of nightly runs'))).toContain('Soak');
    expect(gatedReason(idea('Work: this is not blocked by anything.'))).toBeUndefined();
    expect(gatedReason(idea('Owner-gated: no'))).toBeUndefined();
  });
  it('flags a last Progress line saying verify only, ignores Progress gate words and earlier lines', () => {
    expect(gatedReason(idea('Work.', '- ran\n- verify only, no code change'))).toContain('verify only');
    expect(gatedReason(idea('Work.', '- Recommended known-red.json change: drop x'))).toContain('Recommended');
    expect(gatedReason(idea('Work.', '- verify only\n- started a fix'))).toBeUndefined();
    expect(gatedReason(idea('Work.', 'Blocked by nothing now'))).toBeUndefined();
  });
  it('hides a gated idea from --next (finishedReason) and prints gated lines, not blocked', () => {
    const t = idea('Soak: 3 days', '- note');
    expect(finishedReason('x', t, [])).toContain('gated: Soak: 3 days');
    expect(finishedReason('x', idea('Work.'), [])).toBeUndefined();
    const ctx = { isDone: () => false, running: new Set<string>(), simHold: false };
    expect(isGatedFinish(finishedReason('x', t, []))).toBe(true);
    expect(isGatedFinish(finishedReason('x', idea('Work.', '- HARD STOP'), []))).toBe(false);
    const p = partitionNext(['x', 'd', 'ok'].map((slug) => ({ slug, cls: 'small' as const })), (s) => s === 'd', false, (s) => s === 'x');
    expect(p.shown.map((r) => r.slug)).toEqual(['ok']);
    expect(hiddenLine(p.hidden)).toBe('hidden 2: 1 done, 1 gated');
    expect(blockerLines([{ slug: 'x', text: t }, { slug: 'y', text: idea('Work.') }], ctx)).toEqual(['gated x: Soak: 3 days']);
  });
});

describe('nextOutput blocker kind', () => {
  it('prints kind= per candidate line', () => {
    expect(nextOutput(undefined, [{ slug: 'a', cls: 'small', kind: 'relay' }, { slug: 'b', cls: 'art', kind: 'none' }])).toBe('candidate a [small] kind=relay\ncandidate b [art] kind=none');
  });
});

describe('blockerKind', () => {
  it('labels owner, relay, art, sim and none from idea text', () => {
    expect(blockerKind('---\nblocked-by: owner\n---\nx')).toBe('owner');
    expect(blockerKind('Needs the owner playtest first.')).toBe('owner');
    expect(blockerKind('blocked on backend session')).toBe('relay');
    expect(blockerKind('wait for the art session sheet')).toBe('art');
    expect(blockerKind('Touches src/core/sim.ts')).toBe('sim');
    expect(blockerKind('Small tooling tweak')).toBe('none');
    expect(blockerKind('x', 'roster24-foo')).toBe('owner');
  });
});

describe('orderNextLines', () => {
  it('prints candidates, then blocked lines, then summary lines, keeping text', () => {
    const lines = orderNextLines({ candidates: 'candidate a [small]', blocked: ['blocked b: owner', 'blocked-by c: x'], summary: ['parallel cap: 1', 'hidden 0', 'in-flight d: slug-only (w)'], rest: ['untested t.ts [small]'] });
    expect(lines).toEqual(['candidate a [small]', 'blocked b: owner', 'blocked-by c: x', 'parallel cap: 1', 'hidden 0', 'in-flight d: slug-only (w)', 'untested t.ts [small]']);
  });
});

describe('pool-check-next.ts size', () => {
  it('stays at or under 420 lines (log helpers live in pool-log-store.ts)', () => {
    const n = readFileSync(join(__dirname, '../../tools/ci/pool-check-next.ts'), 'utf8').split('\n').length;
    expect(n).toBeLessThanOrEqual(420);
  });
});
