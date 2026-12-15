import { describe, expect, it } from 'vitest';
import { claudeArgs } from '../../tools/ci/nightly-fix-logic';
import {
  buildRedmainPrompt, dryRunLines, EMPTY_REDMAIN, failKind, FIX_WT, fixBranch, fixSubject, inFixerWindow, isAutomationSubject, isTestFile, nextStep, passOutcome, parseRedmainStatus,
  probeArgv, redmainClaudeArgv, redmainForbidden, roundVerdict, spendStop, splitFailures, weakensTests, type RedmainStatus,
} from '../../tools/ci/redmain-fix-logic';

const at = (h: number, m = 0): Date => new Date(2026, 10, 27, h, m);
const T = 'a'.repeat(40);
const RED = 'd'.repeat(40);

describe('redmain-fix-logic', () => {
  it('fixer window is 07:00-22:00', () => {
    expect([at(6, 59), at(7), at(21, 59), at(22), at(23, 30)].map((d) => inFixerWindow(d))).toEqual([false, true, true, false, false]);
  });
  it('injected OS local minutes win over the Date hours', () => {
    expect(inFixerWindow(at(6, 59), 7 * 60)).toBe(true);
    expect(inFixerWindow(at(7), 6 * 60 + 59)).toBe(false);
    expect(inFixerWindow(at(21, 59), 22 * 60)).toBe(false);
    const rm = { ...EMPTY_REDMAIN };
    const base = { enabled: true, pc: { state: 'red', sha: T, firstRedSha: RED, failed: [] as string[] }, rm, landedInTested: false } as const;
    expect(nextStep({ ...base, now: at(12), localMinutes: 6 * 60 }).kind).toBe('outside-window');
    expect(nextStep({ ...base, now: at(6), localMinutes: 12 * 60 }).kind).not.toBe('outside-window');
  });
  it('redmainForbidden allows src/ (not core) and tests/e2e only', () => {
    const ok = ['src/ui/a.ts', 'src/game/a.test.ts', 'src/ui/a.dom.test.ts', 'tests/e2e/a.spec.ts'];
    expect(redmainForbidden(ok)).toEqual([]);
    const bad = [
      'src/core/a.ts', 'src/core/a.test.ts', 'tests/repo/a.test.ts', 'tests/unit/a.test.ts', 'tests/dom/a.test.ts', 'tests/sim/a.test.ts', 'tests/fixtures/g.json',
      'tools/ci/known-red.json', 'package.json', 'pnpm-lock.yaml', 'vitest.config.ts', 'tsconfig.json', '.claude/x', '.github/x', 'docs/REPO-MAP.md',
      'src/game/assets/manifest.json', '../x', '/abs/x', 'src/ui/a.css', 'src/ui/a.png', 'tests/e2e/a.spec.ts-snapshots/b.png',
    ];
    expect(redmainForbidden(bad)).toEqual(bad);
  });
  it('weakensTests refuses skip, only, fails, skipIf, option flags, retries and expect loss', () => {
    const add = (l: string): string => `+++ b/src/ui/a.test.ts\n+${l}`;
    for (const l of ['it.skip(', 'test.only(', 'describe.only(', 'it.fails(', 'test.fail(', 'it.todo(', 'xit(', 'it.skipIf(a)(', 'describe.runIf(b)(', 'it("x", { skip: true }, () => 1)', 'retries: 2']) {
      expect(weakensTests(add(l), []).length, l).toBeGreaterThan(0);
    }
    const loss = '+++ b/src/ui/a.test.ts\n-expect(a).toBe(1)\n-expect(b).toBe(2)\n+expect(c).toBe(3)';
    expect(weakensTests(loss, []).join()).toMatch(/net loss of 1/);
    expect(weakensTests('', ['src/ui/a.test.ts']).join()).toMatch(/deleted test file/);
    expect(weakensTests('', ['src/ui/a.ts'])).toEqual([]);
  });
  it('weakensTests allows a moved expect, a context line and a header', () => {
    expect(weakensTests('+++ b/src/ui/a.test.ts\n-expect(a).toBe(1)\n+expect(a).toBe(2)', [])).toEqual([]);
    expect(weakensTests('+++ b/x.skip(.ts\n it.skip(x)\n+const a = 1', [])).toEqual([]);
  });
  it('failKind and splitFailures', () => {
    expect(['src/core/x.test.ts', 'src/ui/x.test.ts', 'src/ui/x.dom.test.ts', 'tests/repo/x.test.ts', 'tests/e2e/x.spec.ts', 'typecheck'].map(failKind))
      .toEqual(['fenced', 'core', 'dom', 'repo', 'e2e', 'step']);
    expect(splitFailures(['src/core/x.test.ts', 'src/ui/x.test.ts'])).toEqual({ fixable: ['src/ui/x.test.ts'], fenced: ['src/core/x.test.ts'] });
  });
  it('probeArgv: vitest inside cpu-slot, e2e via the router on the PC, never a Mac override', () => {
    const c = probeArgv('src/ui/x.dom.test.ts');
    expect(c?.env).toEqual({ VITEST_MAX_WORKERS: '2' });
    expect(c?.argv.join(' ')).toContain('cpu-slot.ts -- pnpm exec vitest run --project dom src/ui/x.dom.test.ts');
    const e = probeArgv('menu.spec.ts');
    expect(e?.pcOnly).toBe(true);
    expect(e?.argv.join(' ')).toContain('e2e-route.ts run --pc -- tests/e2e/menu.spec.ts');
    for (const f of ['src/ui/a.test.ts', 'a.spec.ts']) expect(JSON.stringify(probeArgv(f))).not.toMatch(/--local|e2e:local|TTE_E2E_LOCAL|TTE_ALLOW_MAC_E2E|"CI"/);
    expect(probeArgv('typecheck')).toBeNull();
  });
  it('redmainClaudeArgv is the nightly sandbox without Bash', () => {
    const a = redmainClaudeArgv('p');
    expect(a).toEqual(['claude', ...claudeArgs('p')]);
    expect(a[a.indexOf('--tools') + 1]).not.toMatch(/Bash/);
    for (const f of ['--restricted', '--safe-mode', '--strict-mcp-config', '--no-session-persistence']) expect(a).toContain(f);
    expect(a[a.indexOf('--max-budget-usd') + 1]).toBe('5');
    expect(a).not.toContain('--dangerously-skip-permissions');
  });
  it('buildRedmainPrompt names files, culprit, fences and scrubs paths', () => {
    const p = buildRedmainPrompt({
      round: 2, failures: [{ file: 'src/ui/x.test.ts', error: 'boom at /Users/someone/repo/a.ts:1' }],
      culprit: { sha: 'abcdef0123', subject: 'Merge hud (WP-41)', paths: ['src/ui/x.ts'], diff: 'x'.repeat(50_000) }, previous: 'last output',
    });
    expect(p).toContain('src/ui/x.test.ts');
    expect(p).toContain('Round 2 of 3');
    expect(p).toContain('Merge hud (WP-41)');
    expect(p).toContain('[truncated]');
    expect(p).toContain('src/core');
    expect(p).toMatch(/Do not add \.skip/);
    expect(p).not.toContain('/Users/someone');
    expect(p.trim().split('\n').pop()).toMatch(/^End your answer with exactly one line: TRIAGE:/);
  });
  it('names: no .claude segment, branch, subjects, automation', () => {
    expect(FIX_WT.split('/')).not.toContain('.claude');
    expect(fixBranch(T)).toBe(`redmain-fix/${T.slice(0, 10)}`);
    expect(fixSubject(T)).toBe(`red-main fix ${T.slice(0, 7)} (redmain-fix)`);
    expect(['x (nightly-fix)', 'x (redmain-fix)', 'Revert x (WP1, red-main)', 'Merge nightly fixes 2026-11-26 (nightly-fix)'].every(isAutomationSubject)).toBe(true);
    expect(isAutomationSubject('Merge hud polish (WP-41)')).toBe(false);
  });
  it('nextStep table', () => {
    const pc = { state: 'red' as const, sha: T, firstRedSha: RED, failed: ['a'] };
    const rm = (o: Partial<RedmainStatus> = {}): RedmainStatus => ({ ...EMPTY_REDMAIN, redKey: RED, ...o });
    const k = (o: Partial<Parameters<typeof nextStep>[0]>): string => nextStep({ enabled: true, now: at(12), pc, rm: rm(), landedInTested: false, ...o }).kind;
    expect(k({ enabled: false })).toBe('off');
    expect(k({ now: at(23) })).toBe('outside-window');
    expect(k({ pc: { ...pc, state: 'pass' } })).toBe('idle');
    expect(k({ pc: { ...pc, state: 'pass' }, rm: rm({ state: 'landed', landedSha: 'f' }), landedInTested: true })).toBe('mark-fixed');
    expect(k({ pc: { ...pc, state: 'pass' }, rm: rm({ state: 'landed', landedSha: 'f' }) })).toBe('wait-gate');
    expect(nextStep({ enabled: true, now: at(12), pc, rm: rm({ redKey: 'old', state: 'needs-human' }), landedInTested: false }).reset).toBe(true);
    expect(k({ rm: rm({ state: 'needs-human' }) })).toBe('sticky');
    const reason = (r: string): string => nextStep({ enabled: true, now: at(12), pc, rm: rm({ state: 'needs-human', reason: r }), landedInTested: false }).reason;
    expect(reason('boom')).toBe('needs-human: boom');
    expect(reason('needs-human: needs-human: boom')).toBe('needs-human: boom');
    expect(nextStep({ enabled: true, now: at(12), pc, rm: rm({ state: 'landed', landedSha: 'f' }), landedInTested: true }).failedRound).toBe(true);
  });
  it('spendStop and roundVerdict', () => {
    expect(spendStop({ rounds: 0, failClosed: 'bad file' }, 0)).toBe('bad file');
    expect(spendStop({ rounds: 30 }, 0)).toMatch(/cap/);
    expect(spendStop({ rounds: 1 }, 3)).toMatch(/cap 3/);
    expect(spendStop({ rounds: 1 }, 1)).toBeNull();
    const base = { headMoved: false, forbidden: [], weak: [], agent: 'fixed' as const, diffEmpty: false, probeExit: 0, stuck: false };
    expect(roundVerdict(base).verdict).toBe('land');
    expect(roundVerdict({ ...base, probeExit: 1 }).verdict).toBe('retry');
    expect(roundVerdict({ ...base, probeExit: 1, stuck: true }).verdict).toBe('needs-human');
    expect(roundVerdict({ ...base, probeExit: 95 }).verdict).toBe('not-run');
    expect(roundVerdict({ ...base, headMoved: true }).verdict).toBe('needs-human');
    expect(roundVerdict({ ...base, weak: ['it.skip('] }).verdict).toBe('needs-human');
    expect(roundVerdict({ ...base, diffEmpty: true }).verdict).toBe('flaky');
  });
  it('parseRedmainStatus is tolerant', () => {
    expect(parseRedmainStatus('garbage')).toEqual(EMPTY_REDMAIN);
    expect(parseRedmainStatus({ schema: 2, state: 'landed' })).toEqual(EMPTY_REDMAIN);
    expect(parseRedmainStatus({ schema: 1, state: 'landed', rounds: 2 }).rounds).toBe(2);
  });
  it('dryRunLines carries the plan lines', () => {
    const out = dryRunLines({
      enabled: false, now: at(14, 5), nightlyLockHeld: false, pc: { state: 'red', sha: T, firstRedSha: RED, lastGreenSha: null, failed: ['a'] }, fenced: [],
      decision: 'bisect', spentRounds: 4, rmRounds: 0, probes: [['p']], claudeArgv: redmainClaudeArgv('PROMPT'), prompt: 'PROMPT', tested: T,
    }).join('\n');
    expect(out).toMatch(/absent -> a real tick would do nothing/);
    expect(out).toContain('integrateMain');
    expect(out).toContain('<prompt>');
    expect(out).toContain('--no-session-persistence');
  });
  it('passOutcome maps the pc state to an outcome', () => {
    expect(passOutcome('pass', 'r')).toEqual({ outcome: 'green', cannotAct: false });
    expect(passOutcome('red', 'r')).toEqual({ outcome: 'cannot-act:r', cannotAct: true });
    for (const st of [null, undefined, 'running']) expect(passOutcome(st, 'r')).toEqual({ outcome: 'waiting:r', cannotAct: false });
  });
  it('isTestFile matches test/spec files and tests/e2e', () => {
    expect(['a.test.ts', 'b.spec.ts', 'tests/e2e/x.ts', 'src/a.ts'].map(isTestFile)).toEqual([true, true, true, false]);
  });
});
