import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addsSkipMarkers, buildPrompt, canStartFullRun, canStartRound, capTimeout, childFailed, claudeArgs, claudeEnv, collectUnfinished, deadlineFor, deadlineReached, DENIED_TOOLS, noPushEnv, extractFailures, finalState, forbiddenTouched, FULL_RUN_MS, isForbiddenPath, judgeFullRun, MAX_FULL_CYCLES, parseNulList, parsePorcelainZ, parseTriage, pushBlockers, rerunStops, retargets, retryAllowed, classifyReds, redsVerdict, dedupeRefs, blockingReds, knownRedProposal, byTier, errorSig, failureSpendAllowed, normalizeDiff, noProgress, spendAllowed, NIGHT_SPEND_CAP_USD, PER_FAILURE_SPEND_CAP_USD, ROUND_BUDGET_USD, scrub, specPath, statusUsable, stopsLoop, titlePassed, TOOLS, triage, type PushInput, morningReport, type FixStatus, type LandInput, LAND_MARGIN_MS, GATE_ESTIMATE_MS, canStartVerify, verifyVerdict, needsFullRun, integrationRefusals, landBlockers, mergedBranchName } from '../../tools/ci/nightly-fix-logic';
import type { PushStatus } from '../../tools/ci/nightly-push';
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
    expect(deadlineFor(at(23)).getTime()).toBe(at(23).getTime());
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

describe('prompt, triage line, sandbox and env', () => {
  const f = { file: 'menu.spec.ts', title: 'opens', message: 'Timeout 5000ms', tracePath: 'trace.zip' };
  it('prompt has spec, title, error, trace and the hard stops', () => {
    const p = buildPrompt(f, 2, 'still red');
    for (const s of ['tests/e2e/menu.spec.ts', 'opens', 'Timeout 5000ms', 'trace.zip', 'src/core', 'tests/fixtures', 'SIM_VERSION', 'tools/**', 'Round 2', 'still red']) expect(p).toContain(s);
  });
  it('parses the TRIAGE line, else none', () => {
    expect(parseTriage('x\nTRIAGE: {"verdict":"flaky","reason":"r"}\n')).toEqual({ verdict: 'flaky', reason: 'r' });
    expect(parseTriage('TRIAGE: {"verdict":"bogus"}').verdict).toBe('none');
    expect(parseTriage('nothing').verdict).toBe('none');
  });
  it('claude is sandboxed: no user or project settings, file tools only, budget cap, no shell', () => {
    const a = claudeArgs('p');
    expect(a.slice(0, 2)).toEqual(['-p', 'p']);
    expect(a).toContain('--restricted');
    expect(a).not.toContain('--setting-sources');
    expect(a[a.indexOf('--permission-prompts') + 1]).toBe('none');
    expect(a[a.indexOf('--model') + 1]).toBe('sonnet');
    const deny = (JSON.parse(a[a.indexOf('--settings') + 1] ?? '{}') as { permissions: { deny: string[] } }).permissions.deny;
    expect(deny).toEqual(expect.arrayContaining(['Edit(node_modules/**)', 'Write(node_modules/**)', 'Edit(.claude/**)', 'Write(.claude/**)']));
    expect(a).toContain('--strict-mcp-config');
    expect(a).toContain('--max-budget-usd');
    expect(a).not.toContain('--allowedTools');
    expect(a[a.indexOf('--tools') + 1]).toBe(TOOLS.join(','));
    expect(TOOLS.join(' ')).not.toMatch(/Bash|WebFetch|vitest/);
    expect(DENIED_TOOLS).toContain('Bash');
  });
  it('child env is an allowlist with pushes disabled', () => {
    const e = claudeEnv({ PATH: '/bin', HOME: '/h', SSH_AUTH_SOCK: '/s', GITHUB_TOKEN: 't', GIT_DIR: 'x', ANTHROPIC_API_KEY: 'k' });
    expect(e).toMatchObject({ PATH: '/bin', HOME: '/h', ANTHROPIC_API_KEY: 'k', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:' });
    for (const k of ['SSH_AUTH_SOCK', 'GITHUB_TOKEN', 'GIT_DIR']) expect(e).not.toHaveProperty(k);
  });
  it('re-run and gate env: no credentials, pushes disabled', () => {
    const e = noPushEnv({ PATH: '/bin', SSH_AUTH_SOCK: '/s', GITHUB_TOKEN: 't', GH_TOKEN: 'g', GIT_ASKPASS: 'a' });
    expect(e).toMatchObject({ PATH: '/bin', GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:', TTE_CPU_SLOT_SKIP: '1' });
    for (const k of ['SSH_AUTH_SOCK', 'GITHUB_TOKEN', 'GH_TOKEN', 'GIT_ASKPASS']) expect(e).not.toHaveProperty(k);
  });
  it('specPath adds tests/e2e once', () => {
    expect(specPath('a.spec.ts')).toBe('tests/e2e/a.spec.ts');
    expect(specPath('tests/e2e/a.spec.ts')).toBe('tests/e2e/a.spec.ts');
  });
  it('extracts error (scrubbed of ANSI, hosts and absolute paths) and the trace name', () => {
    const msg = '\u001b[31mboom\u001b[0m at /Users/bob/repo/src/a.ts:1 and /srv/x/y.ts on 10.1.2.3 (tests/e2e/a.spec.ts:5) http://localhost:4173/a/b';
    const json = { suites: [{ file: 'a.spec.ts', specs: [{ title: 't', tests: [{ results: [{ status: 'failed', errors: [{ message: msg }], attachments: [{ name: 'trace', path: '/p/t.zip' }] }] }] }] }] };
    const [r] = extractFailures(json, [{ file: 'a.spec.ts', title: 't' }]);
    expect(r?.tracePath).toBe('t.zip');
    expect(r?.message).toContain('boom');
    expect(r?.message).toContain('tests/e2e/a.spec.ts:5');
    expect(r?.message).toContain('http://localhost:4173/a/b');
    for (const bad of ['/Users/bob', '/srv/x', '10.1.2.3', '\u001b']) expect(r?.message).not.toContain(bad);
    expect(scrub('C:\\Users\\bob\\x.ts')).toBe('<path>');
    expect(extractFailures(json, [{ file: 'a.spec.ts', title: 'gone' }])[0]?.message).toMatch(/no error text/);
  });
});

describe('group-run helper', () => {
  it('kills the process group on timeout and reports it', () => {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, ['--import', 'tsx', resolve('tools/ci/group-run.ts'), resolve('.'), '400', 'sh', '-c', 'sleep 30 & wait'], { encoding: 'utf8', timeout: 20_000 });
    const o = JSON.parse(r.stdout.trim()) as { timedOut: boolean; signal: string | null };
    expect(o.timedOut).toBe(true);
    expect(o.signal).toBe('SIGKILL');
    expect(Date.now() - t0).toBeLessThan(15_000);
  });
});

describe('one-screen morning report (pure render)', () => {
  it('ignores push and fix statuses from another sha (stale files)', () => {
    const S = 'a'.repeat(40);
    const OLD = 'b'.repeat(40);
    const night = finishStatus(pendingStatus(S, 'r', 's'), 1, { passed: 5, failed: [{ file: 'menu.spec.ts', title: 'opens' }], flaky: [] }, [], 'f', 'PC');
    const stalePush: PushStatus = { schema: 1, verdict: 'green', sha: OLD, pushed: true, blockers: [], untestedLocal: 0, finishedAt: 't' };
    const staleFix: FixStatus = { schema: 1, state: 'fixed-pushed', sha: OLD, finishedAt: 't', pushed: true, results: [], blockers: [], pushedSha: OLD };
    const t = morningReport({ status: night, fix: staleFix, push: stalePush, nowMs: Date.now() });
    expect(t[0]).toMatch(/^NOT PUSHED/);
    expect(t.join('\n')).not.toContain('bbbbbbb');
    const same = morningReport({ status: night, fix: { ...staleFix, sha: S, pushedSha: S }, push: undefined, nowMs: Date.now() });
    expect(same[0]).toBe('PUSHED aaaaaaa to origin/main');
  });
  const SHA = 'a'.repeat(40);
  const night = (failed: { file: string; title: string }[]) => finishStatus(pendingStatus(SHA, 'r', 's'), 1, { passed: 5, failed, flaky: [] }, [], 'f', 'PC');
  const fix = (state: FixStatus['state'], pushed: boolean, results: FixStatus['results'], extra: Partial<FixStatus> = {}): FixStatus => ({ schema: 1, state, sha: SHA, finishedAt: '2026-11-25T03:00:00.000Z', pushed, results, blockers: [], ...extra });
  const pushed: PushStatus = { schema: 1, verdict: 'known-red', sha: SHA, pushed: true, blockers: [], untestedLocal: 2, finishedAt: 't' };
  const now = new Date('2026-11-25T08:00:00Z').getTime();

  it('surfaces the claude preflight blocker at the top even behind another push blocker', () => {
    const auth = 'claude not authenticated in the nightly env (see ~/.config/tte/claude-env): Not logged in';
    const p: PushStatus = { schema: 1, verdict: 'new-red', sha: SHA, pushed: false, blockers: ['gate:commit red'], untestedLocal: 0, finishedAt: 't' };
    const t = morningReport({ status: night([]), fix: fix('needs-human', false, [], { blockers: [auth] }), push: p, nowMs: now });
    expect(t[0]).toBe('NOT PUSHED: gate:commit red');
    expect(t[1]).toBe(`PREFLIGHT BLOCKER: ${auth}`);
  });
  it('pushed: first line PUSHED, count of untested local commits', () => {
    const t = morningReport({ status: night([]), fix: undefined, push: pushed, nowMs: now });
    expect(t[0]).toBe('PUSHED aaaaaaa to origin/main');
    expect(t.at(-1)).toBe('untested local commits on main: 2');
  });
  it('needs-human: table row with tier, class, rounds, last 3 error lines, the e2e command and the kept branch', () => {
    const f = fix('needs-human', false, [{ file: 'match-end.spec.ts', title: 'ends | cleanly', outcome: 'needs-human', rounds: 3, reason: 'r', tier: 'P0', errorTail: ['e1', 'e2', 'e3'] }], { blockers: ['3 rounds failed'], keptBranch: 'nightly-fix-kept/2026-11-25' });
    const t = morningReport({ status: night([{ file: 'match-end.spec.ts', title: 'x' }]), fix: f, push: undefined, nowMs: now });
    expect(t[0]).toBe('NOT PUSHED: 3 rounds failed');
    expect(t).toContain('| tests/e2e/match-end.spec.ts | ends / cleanly | P0 | real | 3 | needs-human | e1 / e2 / e3 |');
    expect(t).toContain('  - ends / cleanly'.replace('/', '|') + ': corepack pnpm e2e -- tests/e2e/match-end.spec.ts');
    expect(t.join('\n')).toContain('branch nightly-fix-kept/2026-11-25');
  });
  it('gate red: reason is first line and the gate tail is shown', () => {
    const p: PushStatus = { ...pushed, pushed: false, blockers: ['gate:commit failed on the tested commit'], gateTail: ['FAIL a.test.ts', 'boom'] };
    const t = morningReport({ status: night([]), fix: undefined, push: p, nowMs: now });
    expect(t[0]).toBe('NOT PUSHED: gate:commit failed on the tested commit');
    expect(t).toContain('  | FAIL a.test.ts');
  });
  it('all flaky/P2: proposes known-red JSON, nothing to rerun, no host leaks', () => {
    const f = fix('fixed-pushed', true, [
      { file: 'a.spec.ts', title: 'flaky one', outcome: 'flaky', rounds: 0, reason: 'passed on retry', tier: 'P1' },
      { file: 'b.spec.ts', title: 'p2 one', outcome: 'p2-record', rounds: 0, reason: 'ssh://user@10.0.0.5/x', tier: 'P2', errorTail: ['at ssh://user@10.0.0.5/x'] },
    ]);
    const t = morningReport({ status: night([]), fix: f, push: undefined, nowMs: now });
    const text = t.join('\n');
    expect(t[0]).toBe('PUSHED aaaaaaa to origin/main');
    expect(text).toContain('flaky-on-retry');
    expect(text).toContain('"file":"tests/e2e/a.spec.ts","titleIncludes":"flaky one","tier":"P1","firstSeen":"2026-11-25"');
    expect(text).not.toContain('corepack pnpm e2e --');
    expect(text).not.toContain('10.0.0.5');
  });
});

describe('WP3a verify and landing logic (pure)', () => {
  const at = (h: number, m = 0): Date => new Date(2026, 10, 25, h, m, 0, 0);
  const pass = (t: { file: string; title: string }): { suites: unknown[] } => ({ suites: [{ file: t.file, specs: [{ title: t.title, tests: [{ status: 'expected', results: [{ status: 'passed' }] }] }] }] });
  const fail = (t: { file: string; title: string }): { suites: unknown[] } => ({ suites: [{ file: t.file, specs: [{ title: t.title, tests: [{ status: 'unexpected', results: [{ status: 'failed' }] }] }] }] });
  const join2 = (...p: { suites: unknown[] }[]): unknown => ({ suites: p.flatMap((x) => x.suites) });
  const a = { file: 'a.spec.ts', title: 'a' };
  const b = { file: 'b.spec.ts', title: 'b' };

  it('constants: 5 min land margin, gate estimate 15 min', () => {
    expect(LAND_MARGIN_MS).toBe(5 * 60_000);
    expect(GATE_ESTIMATE_MS).toBe(15 * 60_000);
  });
  it('canStartVerify needs rerun + gate + margin (60 min) before the 07:00 stop', () => {
    expect(canStartVerify(at(1).getTime(), at(5, 59))).toBe(true);
    expect(canStartVerify(at(1).getTime(), at(6, 1))).toBe(false);
  });
  it('verifyVerdict: all todo green and no new red', () => {
    const v = verifyVerdict({ child: { code: 0 }, json: join2(pass(a), pass(b)), todo: [a, b], baseline: [a, b], known: [] });
    expect(v).toMatchObject({ ran: true, green: true, greenCount: 2, newReds: [] });
  });
  it('verifyVerdict: exit 0 with a todo not passed is not green; a red outside the baseline is new', () => {
    const c = { file: 'c.spec.ts', title: 'c' };
    const v = verifyVerdict({ child: { code: 1 }, json: join2(pass(a), fail(b), fail(c)), todo: [a, b], baseline: [a, b], known: [] });
    expect(v.green).toBe(false);
    expect(v.greenCount).toBe(1);
    expect(v.newReds).toEqual([c]);
    expect(verifyVerdict({ child: { code: 0 }, json: { suites: [] }, todo: [a], baseline: [a], known: [] }).green).toBe(false);
  });
  it('verifyVerdict: router stop, signal, timeout, or no JSON is not ran', () => {
    for (const child of [{ code: 95 }, { code: 0, signal: 'SIGTERM' }, { code: 1, timedOut: true }, { code: 2 }]) expect(verifyVerdict({ child, json: pass(a), todo: [a], baseline: [], known: [] }).ran).toBe(false);
    expect(verifyVerdict({ child: { code: 0 }, json: undefined, todo: [a], baseline: [], known: [] }).ran).toBe(false);
  });
  it('needsFullRun: only when the diff leaves the re-run spec files', () => {
    expect(needsFullRun(['tests/e2e/a.spec.ts'], ['a.spec.ts'])).toBe(false);
    expect(needsFullRun(['tests/e2e/a.spec.ts', 'src/game/x.ts'], ['tests/e2e/a.spec.ts'])).toBe(true);
    expect(needsFullRun(['tests/e2e/other.spec.ts'], ['a.spec.ts'])).toBe(true);
    expect(needsFullRun([], ['a.spec.ts'])).toBe(false);
  });
  it('integrationRefusals: empty when all is well, one reason per violated condition', () => {
    const ok = { msLeft: 3600_000, mainCheckedOutHere: true, headIsMain: true, trackedClean: true, operationsInProgress: [], testedIsAncestor: true, mergeTreeClean: true, markersClean: true, forbidden: [] };
    expect(integrationRefusals(ok)).toEqual([]);
    expect(integrationRefusals({ ...ok, mergeTreeClean: undefined, markersClean: undefined })).toEqual([]);
    expect(integrationRefusals({ ...ok, msLeft: 1000 })).toHaveLength(1);
    expect(integrationRefusals({ ...ok, trackedClean: false, headIsMain: false })).toHaveLength(2);
    expect(integrationRefusals({ ...ok, operationsInProgress: ['MERGE_HEAD'] })[0]).toContain('MERGE_HEAD');
    expect(integrationRefusals({ ...ok, testedIsAncestor: false, mergeTreeClean: false, markersClean: false, mainCheckedOutHere: false })).toHaveLength(4);
    expect(integrationRefusals({ ...ok, forbidden: ['tools/x.ts'] })[0]).toContain('tools/x.ts');
  });
  it('landBlockers: empty when every condition holds, each failing one blocks', () => {
    const ok: LandInput = { shaIsHex: true, noEnvOverride: true, beforeDeadline: true, sameSpecsGreen: true, gateCommitOk: true, collateralOk: true, mergeOk: true, integrated: true, originIsAncestor: true, hasCommits: true };
    expect(landBlockers(ok)).toEqual([]);
    for (const k of Object.keys(ok) as (keyof LandInput)[]) expect(landBlockers({ ...ok, [k]: false }), k).toHaveLength(1);
    expect(landBlockers({ ...ok, originIsAncestor: false })[0]).toContain('never forced');
  });
  it('mergedBranchName: base, then -2 .. -19, then undefined', () => {
    expect(mergedBranchName('2026-11-25', () => false)).toBe('nightly-fix-merged/2026-11-25');
    const taken = new Set(['nightly-fix-merged/2026-11-25', 'nightly-fix-merged/2026-11-25-2']);
    expect(mergedBranchName('2026-11-25', (n) => taken.has(n))).toBe('nightly-fix-merged/2026-11-25-3');
    expect(mergedBranchName('2026-11-25', () => true)).toBeUndefined();
  });
  it('morningReport headline prefers pushedSha over sha', () => {
    const f: FixStatus = { schema: 1, state: 'fixed-pushed', sha: 'a'.repeat(40), finishedAt: '2026-11-25T03:00:00.000Z', pushed: true, results: [], blockers: [], pushedSha: 'b'.repeat(40), mergeSha: 'b'.repeat(40) };
    expect(morningReport({ status: undefined, fix: f, push: undefined, nowMs: 0 })[0]).toBe('PUSHED bbbbbbb to origin/main');
    const noPushed: FixStatus = { schema: 1, state: 'fixed-pushed', sha: f.sha, finishedAt: f.finishedAt, pushed: true, results: [], blockers: [] };
    expect(morningReport({ status: undefined, fix: noPushed, push: undefined, nowMs: 0 })[0]).toBe('PUSHED aaaaaaa to origin/main');
  });
});
