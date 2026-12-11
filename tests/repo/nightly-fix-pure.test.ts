import { describe, expect, it } from 'vitest';
import { addsSkipMarkers, canStartFullRun, canStartRound, capTimeout, childFailed, collectUnfinished, deadlineFor, deadlineReached, finalState, forbiddenTouched, FULL_RUN_MS, isForbiddenPath, judgeFullRun, MAX_FULL_CYCLES, parseNulList, parsePorcelainZ, pushBlockers, rerunStops, retargets, retryAllowed, classifyReds, redsVerdict, dedupeRefs, blockingReds, knownRedProposal, byTier, errorSig, failureSpendAllowed, normalizeDiff, noProgress, spendAllowed, NIGHT_SPEND_CAP_USD, PER_FAILURE_SPEND_CAP_USD, ROUND_BUDGET_USD, statusUsable, stopsLoop, titlePassed, triage, type PushInput } from '../../tools/ci/nightly-fix-logic';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { SHA } from './nightly-fix-harness';

describe('forbidden paths', () => {
  it.each([
    'src/core/sim/step.ts', 'src/core/version.ts', 'tests/fixtures/golden/a.json', 'tests/fixtures/balance/x.json', 'tools/ci/size-budget.json', 'docs/REPO-MAP.md',
    'src/game/assets/manifest.generated.json', 'package.json', 'pnpm-lock.yaml', 'CLAUDE.md', '.claude/settings.json', '.github/workflows/nightly.yml',
    'tools/ci/nightly-fix.ts', 'tools/ci/known-red.json', 'tools/gen/anything.ts', 'tests/repo/docs.test.ts', 'eslint.config.js', 'tsconfig.json', 'src/game/tsconfig.app.json',
    'playwright.config.ts', 'playwright.pages.config.ts', 'vitest.config.ts', 'vite.config.ts', '.dependency-cruiser.cjs',
    'war/WEB-INF/user.properties', '.env.local', 'keys/id_ed25519', 'x/server.pem', 'config/credentials.json',
    '.npmrc', '.pnpmfile.cjs', '.gitleaksignore', '.gitignore', '.gitattributes', 'public/assets/a.png', 'tests/visual/__baselines__/a.png', 'docs/TESTING.md', 'tests/browser/a.test.ts',
    '.claude/settings.local.json', 'node_modules/x/index.js', 'README.md',
    '../outside.ts', '/etc/passwd', './src//core/x.ts',
  ])('blocks %s', (p) => {
    expect(isForbiddenPath(p)).toBe(true);
  });
  it.each(['tests/e2e/menu.spec.ts', 'src/game/scenes/menu.ts', 'tests/e2e/helpers/wait.ts', 'src/corex/a.ts', 'src/game/a.ts'])('allows %s', (p) => {
    expect(isForbiddenPath(p)).toBe(false);
  });
  it('lists only the offenders and reads -z lists (renames, untracked)', () => {
    const out = ' M tests/e2e/a.spec.ts\0?? src/core/new.ts\0R  b.ts\0src/core/old.ts\0';
    expect(parsePorcelainZ(out)).toEqual(['tests/e2e/a.spec.ts', 'src/core/new.ts', 'b.ts', 'src/core/old.ts']);
    expect(forbiddenTouched(parsePorcelainZ(out))).toEqual(['src/core/new.ts', 'b.ts', 'src/core/old.ts']);
    expect(parseNulList('a\0b c\0')).toEqual(['a', 'b c']);
  });
});

describe('rounds, stops and green', () => {
  it('no round-count cap: only the per-night spend cap (one constant) limits the rounds', () => {
    const last = NIGHT_SPEND_CAP_USD / ROUND_BUDGET_USD;
    expect(spendAllowed(0)).toBe(true);
    expect(spendAllowed(last - 1)).toBe(true);
    expect(spendAllowed(last)).toBe(false);
  });
  it('per-failure share: a third of the night cap', () => {
    expect(PER_FAILURE_SPEND_CAP_USD).toBe(NIGHT_SPEND_CAP_USD / 3);
    expect(failureSpendAllowed(PER_FAILURE_SPEND_CAP_USD / ROUND_BUDGET_USD - 1)).toBe(true);
    expect(failureSpendAllowed(PER_FAILURE_SPEND_CAP_USD / ROUND_BUDGET_USD)).toBe(false);
  });
  it('normalizeDiff drops comment-only and blank lines, keeps diff order, and treats # as a comment only in sh/yaml/py files', () => {
    expect(normalizeDiff('--- a/x.ts\n+++ b/x.ts\n+  // note\n+\n+ * doc\n+/* c */')).toBe('');
    expect(normalizeDiff('+  a(  1 );\n-b')).toBe('+a( 1 );\n-b');
    expect(normalizeDiff('+a\n+b')).not.toBe(normalizeDiff('+b\n+a')); // reordering statements is a real change
    expect(normalizeDiff('+++ b/x.ts\n+  #secret = 1;\n+#menu { color: red }')).toBe('+#secret = 1;\n+#menu { color: red }');
    expect(normalizeDiff('--- a/x.py\n+++ b/x.py\n+  # why\n+x = 1')).toBe('+x = 1');
    expect(normalizeDiff('--- a/x.ts\n+++ b/x.ts\n+--- not a header\n')).toBe('+--- not a header');
  });
  it('errorSig: first three lines, numbers masked on the first, durations everywhere, values kept so a different value is progress', () => {
    expect(errorSig('\n  Error: Timeout 5000ms waiting for #menu 3\nmore')).toBe('Error: Timeout #ms waiting for #menu # | more');
    expect(errorSig('Error: Timeout 7500ms waiting for 3 items')).toBe('Error: Timeout #ms waiting for # items');
    expect(errorSig('Error: width 2px')).toBe('Error: width #px');
    const m = (v: number) => `Error: expect(received).toBe(expected)\n\nExpected: 5\nReceived: ${String(v)}`;
    expect(errorSig(m(3))).not.toBe(errorSig(m(4)));
    expect(errorSig('Error: x\n\nExpected: 5\nReceived: 3 in 120ms')).toBe(errorSig('Error: x\n\nExpected: 5\nReceived: 3 in 9ms'));
    expect(errorSig('(no error text in the collected results)')).toBe('');
  });
  it('noProgress: any earlier same normalised diff (same base) or same error stops; the first round never does', () => {
    const sig = (diff: string, error = '', base = 'h0') => ({ base, diff: normalizeDiff(diff), error });
    const A = sig('+a');
    const B = sig('+b');
    expect(noProgress([], A)).toBe(false);
    expect(noProgress([A], B)).toBe(false);
    expect(noProgress([A, B], sig('+a'))).toBe(true); // A,B,A oscillation
    expect(noProgress([A], sig('+  a  '))).toBe(true); // whitespace only
    expect(noProgress([sig('+a')], sig('+a\n+// why'))).toBe(true); // comment only
    expect(noProgress([sig('+a\n+b')], sig('+b\n+a'))).toBe(false); // reordered statements are progress
    expect(noProgress([A], sig('+a', '', 'h1'))).toBe(false); // another base is a different change
    expect(noProgress([sig('+a', 'Error: x')], sig('+z', 'Error: x', 'h1'))).toBe(true);
    expect(noProgress([sig('+a', '')], sig('+b', ''))).toBe(false);
  });
  it('byTier orders P0 before P1 before P2, stable within a tier', () => {
    const tf = (t: { title: string }): 'P0' | 'P1' | 'P2' => (t.title.startsWith('z') ? 'P0' : t.title.startsWith('m') ? 'P2' : 'P1');
    const r = byTier([{ file: 'a', title: 'm1' }, { file: 'a', title: 'b1' }, { file: 'a', title: 'z1' }, { file: 'a', title: 'b2' }], tf);
    expect(r.map((x) => x.title)).toEqual(['z1', 'b1', 'b2', 'm1']);
  });
  it('stops the loop on router exits 89/94/95/96, unknown codes, signals and timeouts, not on green/red', () => {
    for (const c of [89, 94, 95, 96, 93, 97, 130, 124]) expect(stopsLoop(c)).toBe(true);
    expect(stopsLoop(0)).toBe(false);
    expect(stopsLoop(1)).toBe(false);
    expect(rerunStops({ code: 1 })).toBe(false);
    expect(rerunStops({ code: 1, signal: 'SIGKILL' })).toBe(true);
    expect(rerunStops({ code: 0, timedOut: true })).toBe(true);
    expect([childFailed({ code: 0 }), childFailed({ code: 2 }), childFailed({ code: 0, signal: 'SIGTERM' }), childFailed({ code: 0, timedOut: true })]).toEqual([false, true, true, true]);
  });
  it('triage: fixed, flaky, retry, unfixed, forbidden and agent needs-human', () => {
    const base = { round: 1, forbidden: [], agent: 'none', diffEmpty: false, rerunExit: 0 } as const;
    expect(triage(base).outcome).toBe('fixed');
    expect(triage({ ...base, diffEmpty: true }).outcome).toBe('flaky');
    expect(triage({ ...base, rerunExit: 1 }).outcome).toBe('retry');
    expect(triage({ ...base, rerunExit: 1, round: 30 }).outcome).toBe('retry');
    expect(triage({ ...base, rerunExit: 1, round: 2, noProgress: true }).outcome).toBe('needs-human');
    expect(triage({ ...base, forbidden: ['src/core/a.ts'] }).outcome).toBe('needs-human');
    expect(triage({ ...base, agent: 'needs-human' }).outcome).toBe('needs-human');
  });
  it('green means the title passed, not skipped, not missing', () => {
    const j = (status: string, last: string) => ({ suites: [{ file: 'a.spec.ts', specs: [{ title: 't', file: 'a.spec.ts', tests: [{ status, results: [{ status: last }] }] }] }] });
    const ref = { file: 'tests/e2e/a.spec.ts', title: 't' };
    expect(titlePassed(j('expected', 'passed'), ref)).toBe(true);
    expect(titlePassed(j('skipped', 'skipped'), ref)).toBe(false);
    expect(titlePassed(j('unexpected', 'failed'), ref)).toBe(false);
    expect(titlePassed(j('expected', 'passed'), { file: 'a.spec.ts', title: 'other' })).toBe(false);
    expect(titlePassed(undefined, ref)).toBe(false);
  });
  it('rejects diffs that weaken the test', () => {
    for (const l of ['+  test.skip(true);', '+test.fixme(', '+ it.only(', '+  test.fail();', '+ retries: 2,']) expect(addsSkipMarkers(`--- a\n+++ b\n${l}`)).toHaveLength(1);
    for (const l of ['+ it.fails("x", () => {', '+ test.todo("x")', '+ xit("x", f)', '+ xdescribe("x", f)', '+ test.describe.configure({ mode: "serial" });']) expect(addsSkipMarkers(l)).toHaveLength(1);
    expect(addsSkipMarkers('- expect(a).toBe(1);\n+ await go();')).toHaveLength(1);
    expect(addsSkipMarkers('- expect(a).toBe(1);\n+ expect(a).toBe(2);')).toEqual([]);
    expect(addsSkipMarkers('+++ b/x.skip(\n- test.skip(\n+ await page.waitForSelector(".x");')).toEqual([]);
  });
  it('status usable: fresh, and for collect-and-fix collected this run; deadline 4 h or 22:00', () => {
    const s = finishStatus(pendingStatus('c'.repeat(40), 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'a', title: 'b' }], flaky: [] }, [], '2026-11-20T06:00:00.000Z', 'PC');
    const t = Date.parse('2026-11-20T07:00:00.000Z');
    expect(statusUsable(s, t)).toBe(true);
    expect(statusUsable(s, t + 40 * 3600_000)).toBe(false);
    expect(statusUsable(s, t, '2026-11-20T06:30:00.000Z')).toBe(false);
    expect(statusUsable(s, t, '2026-11-20T05:30:00.000Z')).toBe(true);
    const noon = new Date(2026, 10, 20, 12, 0, 0);
    expect(deadlineReached(noon.getTime(), noon)).toBe(false);
    expect(deadlineReached(noon.getTime() - 6 * 3600_000, noon)).toBe(true);
    expect(deadlineReached(noon.getTime(), new Date(2026, 10, 20, 22, 0, 0))).toBe(true);
  });
});

describe('cycle timing: deadline, retry wait, round and full-run budgets', () => {
  const at = (h: number, m = 0): Date => new Date(2026, 10, 20, h, m, 0);
  it('a night run (before 07:00) stops at 07:00 the same morning, a daytime run at 22:00', () => {
    expect(deadlineFor(at(2))).toEqual(at(7));
    expect(deadlineFor(at(6, 59))).toEqual(at(7));
    expect(deadlineFor(at(12))).toEqual(at(22));
    expect(deadlineFor(at(23)).getTime()).toBe(new Date(2026, 10, 21, 7, 0, 0).getTime());
    expect(deadlineReached(at(2).getTime(), at(6, 59))).toBe(false);
    expect(deadlineReached(at(2).getTime(), at(7))).toBe(true);
  });
  it('no round or full run starts that cannot finish before the deadline', () => {
    const start = at(2).getTime();
    expect(canStartRound(start, at(6, 25))).toBe(true); // a claude round plus a re-run: 20 + 15 min
    expect(canStartRound(start, at(6, 26))).toBe(false);
    expect(canStartFullRun(start, at(5, 15))).toBe(true); // 90 min full run plus a 15 min gate:push
    expect(canStartFullRun(start, at(5, 16))).toBe(false);
    expect(FULL_RUN_MS).toBe(90 * 60_000);
  });
  it('child timeouts are capped at the time left (at least a second)', () => {
    const start = at(2).getTime();
    expect(capTimeout(25 * 60_000, start, at(6, 50))).toBe(10 * 60_000);
    expect(capTimeout(25 * 60_000, start, at(3))).toBe(25 * 60_000);
    expect(capTimeout(25 * 60_000, start, at(8))).toBe(1000);
  });
  const pending = pendingStatus(SHA, 'raw-1', 's');
  const busy = { ...pending, state: 'not-run' as const, exit: 95, reason: 'PC busy' };
  it('unfinished = pending, or not-run for PC busy/unreachable; pass, red and other not-run are finished', () => {
    expect(collectUnfinished(pending)).toBe(true);
    expect(collectUnfinished(busy)).toBe(true);
    expect(collectUnfinished({ ...busy, exit: 94 })).toBe(true);
    expect(collectUnfinished({ ...busy, exit: 97 })).toBe(false);
    expect(collectUnfinished({ ...busy, state: 'red' })).toBe(false);
    expect(collectUnfinished(undefined)).toBe(false);
  });
  it('retries every 20 min while the next try starts by 04:30, never later', () => {
    const start = at(2);
    expect(retryAllowed(busy, start, at(2))).toBe(true);
    expect(retryAllowed(busy, start, at(4, 10))).toBe(true);
    expect(retryAllowed(busy, start, at(4, 11))).toBe(false);
    expect(retryAllowed({ ...busy, state: 'red' }, start, at(2))).toBe(false);
  });
  it('a daytime manual run never waits past its own hard stop minus one round', () => {
    expect(retryAllowed(busy, at(10), at(10))).toBe(true);
    expect(retryAllowed(busy, at(10), at(21, 30))).toBe(false);
    expect(retryAllowed(busy, at(10), at(23))).toBe(false);
  });
  it('MAX_FULL_CYCLES is 2', () => {
    expect(MAX_FULL_CYCLES).toBe(2);
  });
});

describe('classifyReds', () => {
  const tierFor = (t: { file: string }): 'P0' | 'P1' | 'P2' => (t.file.startsWith('polish') ? 'P2' : t.file.startsWith('core') ? 'P0' : 'P1');
  const ref = (file: string, title: string) => ({ file, title });
  const pass = (t: { file: string; title: string }): unknown => ({ suites: [{ file: t.file, specs: [{ title: t.title, tests: [{ status: 'expected', results: [{ status: 'passed' }] }] }] }] });
  const fail = (t: { file: string; title: string }): unknown => ({ suites: [{ file: t.file, specs: [{ title: t.title, tests: [{ status: 'unexpected', results: [{ status: 'failed' }] }] }] }] });
  const both = (a: { file: string; title: string }, b: { file: string; title: string }): unknown => ({ suites: [...(pass(a) as { suites: unknown[] }).suites, ...(fail(b) as { suites: unknown[] }).suites] });
  it.each([
    ['passed on retry, P1', 'x.spec.ts', 'ran-pass', 'flaky-on-retry'],
    ['passed on retry, P2', 'polish.spec.ts', 'ran-pass', 'flaky-on-retry'],
    ['failed on retry, P1', 'x.spec.ts', 'ran-fail', 'real'],
    ['failed on retry, P0', 'core.spec.ts', 'ran-fail', 'real'],
    ['failed on retry, P2', 'polish.spec.ts', 'ran-fail', 'p2-record'],
    ['router stopped, P1', 'x.spec.ts', 'stopped', 'unclassified'],
    ['router stopped, P2', 'polish.spec.ts', 'stopped', 'unclassified'],
  ])('%s', (_n, file, how, cls) => {
    const t = ref(file, 't');
    const retry = how === 'stopped' ? ({ kind: 'stopped', reason: 'router exit 94' } as const) : ({ kind: 'ran', json: how === 'ran-pass' ? pass(t) : fail(t) } as const);
    expect(classifyReds([t], retry, tierFor)[0]).toMatchObject({ cls });
  });
  it('a title missing from the retry results is real, not flaky', () => {
    expect(classifyReds([ref('x.spec.ts', 't')], { kind: 'ran', json: { suites: [] } }, tierFor)[0]?.cls).toBe('real');
  });
  it('6 entries -> 4 distinct -> 2 flaky + 2 P2 -> clean-push; a real P1 blocks; 40 real reds are still fixed (no broken night)', () => {
    const six = [ref('a.spec.ts', 'a'), ref('a.spec.ts', 'a'), ref('b.spec.ts', 'b'), ref('b.spec.ts', 'b'), ref('polish.spec.ts', 'c'), ref('polish2.spec.ts', 'd')];
    expect(dedupeRefs(six)).toHaveLength(4);
    const json = { suites: [...(pass(ref('a.spec.ts', 'a')) as { suites: unknown[] }).suites, ...(pass(ref('b.spec.ts', 'b')) as { suites: unknown[] }).suites, ...(fail(ref('polish.spec.ts', 'c')) as { suites: unknown[] }).suites, ...(fail(ref('polish2.spec.ts', 'd')) as { suites: unknown[] }).suites] };
    const c = classifyReds(six, { kind: 'ran', json }, tierFor);
    expect(c.map((r) => r.cls)).toEqual(['flaky-on-retry', 'flaky-on-retry', 'p2-record', 'p2-record']);
    expect(redsVerdict(c)).toBe('clean-push');
    expect(blockingReds(c)).toEqual([]);
    expect(knownRedProposal(c[2] as (typeof c)[number], '2026-11-25')).toContain('"titleIncludes":"c"');
    const withReal = classifyReds([...six, ref('x.spec.ts', 'z')], { kind: 'ran', json: both(ref('a.spec.ts', 'a'), ref('x.spec.ts', 'z')) }, tierFor);
    expect(redsVerdict(withReal)).toBe('fix');
    const many = Array.from({ length: 40 }, (_, i) => ref('x.spec.ts', `t${String(i)}`));
    expect(redsVerdict(classifyReds(many, { kind: 'ran', json: { suites: [] } }, tierFor))).toBe('fix');
  });
});

describe('judging a full re-run', () => {
  const t = (title: string) => ({ file: 'menu.spec.ts', title });
  const known = [{ file: 'tests/e2e/menu.spec.ts', titleIncludes: 'known' }];
  it('a red absent from the pre-fix nightly is new (collateral); one that was red before is remaining', () => {
    const v = judgeFullRun({ passed: 5, failed: [t('opens'), t('collateral')], flaky: [] }, [t('opens')], []);
    expect(v.newReds).toEqual([t('collateral')]);
    expect(v.remaining).toEqual([t('opens')]);
  });
  it('flaky and known-red never count as new reds', () => {
    const v = judgeFullRun({ passed: 5, failed: [t('a known one')], flaky: [t('wobbly')] }, [t('opens')], known);
    expect(v).toEqual({ newReds: [], remaining: [] });
  });
  it('only a red whose fix did not hold is chased again', () => {
    const r = (title: string, outcome: 'fixed' | 'flaky' | 'needs-human' | 'unfixed') => ({ ...t(title), outcome, rounds: 1, reason: '' });
    const v = { newReds: [], remaining: [t('a'), t('b'), t('c'), t('d')] };
    expect(retargets(v, [r('a', 'fixed'), r('b', 'flaky'), r('c', 'needs-human'), r('d', 'unfixed')])).toEqual([t('a')]);
  });
});

describe('push preconditions', () => {
  const good: PushInput = { hasCommits: true, shaOnOrigin: true, mergeOk: true, forbidden: [], markersClean: true, gatePushOk: true, rerunGreen: true, originUnmoved: true, noEnvOverride: true };
  it('pushes only when everything holds', () => {
    expect(pushBlockers(good)).toEqual([]);
  });
  it.each([
    ['hasCommits', false], ['shaOnOrigin', false], ['mergeOk', false], ['markersClean', false], ['gatePushOk', false], ['rerunGreen', false], ['originUnmoved', false], ['noEnvOverride', false],
  ] as const)('blocks when %s fails', (k, v) => {
    expect(pushBlockers({ ...good, [k]: v })).toHaveLength(1);
  });
  it('blocks on forbidden paths in the merged diff', () => {
    expect(pushBlockers({ ...good, forbidden: ['src/core/a.ts'] })).toHaveLength(1);
  });
  it('final state', () => {
    const r = (outcome: 'fixed' | 'flaky' | 'needs-human' | 'unfixed') => ({ file: 'a', title: 'b', outcome, rounds: 1, reason: '' });
    expect(finalState([r('fixed'), r('flaky')], true)).toBe('fixed-pushed');
    expect(finalState([r('fixed')], false)).toBe('red-unfixed');
    expect(finalState([r('fixed'), r('needs-human')], true)).toBe('needs-human');
    expect(finalState([r('unfixed')], true)).toBe('red-unfixed');
  });
});
