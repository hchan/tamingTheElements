import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fix, main, readSpent, report } from '../../tools/ci/nightly-fix';
import { localDay, NIGHT_SPEND_CAP_USD, PER_FAILURE_SPEND_CAP_USD, ROUND_BUDGET_USD } from '../../tools/ci/nightly-fix-logic';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { calls, classifies, claudeCalls, clock, deps, dir, envs, fullRunCalls, go, kept, lockSeen, out, pushes, resetCalls, setClock, sleeps, status, timeoutEnds, writeRed, useHarness, SHA, NOON } from './nightly-fix-harness';

describe('nightly-fix command (fake runner)', () => {
  useHarness();

  it('too little time before 07:00 to verify: fixes are kept, no verify run starts, no push', () => {
    go({ clock: new Date(2026, 10, 20, 6, 10, 0) });
    expect(claudeCalls()).toHaveLength(1);
    expect(fullRunCalls()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(calls.some((c) => c.includes('gate:commit'))).toBe(false);
    expect(status().blockers.join(' ')).toContain('not enough time');
    expect(kept()).toBe(true);
    expect(status().keptBranch).toBe('nightly-fix-kept/2026-11-20');
  });
  it('past the hard stop: no round starts at all', () => {
    go({ clock: new Date(2026, 10, 20, 6, 50, 0) });
    expect(claudeCalls()).toEqual([]);
    expect(fullRunCalls()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(status().results[0]).toMatchObject({ outcome: 'unfixed' });
  });
  it('flaky and known-red specs never start a fix round: a status with no unrecorded failure does nothing', () => {
    const flakyOnly = finishStatus(pendingStatus(SHA, 'raw-1', 's'), 0, { passed: 5, failed: [], flaky: [{ file: 'menu.spec.ts', title: 'wobbly' }] }, [], new Date(2026, 10, 20, 6, 0, 0).toISOString(), 'PC');
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(flakyOnly));
    expect(fix(deps(), false)).toBe(0);
    expect(calls).toEqual([]);
  });
  it('origin moved during the run: M is merged locally but not pushed', () => {
    go({ originMoves: true });
    expect(pushes()).toEqual([]);
    expect(status().blockers.join(' ')).toContain('origin/main');
  });
  it('a forbidden path in the diff: no commit, no re-run, needs-human', () => {
    go({ names: 'src/core/sim/step.ts\0' });
    expect(calls.some((c) => c.startsWith('git commit') && !c.includes('temporary commit'))).toBe(false);
    expect(calls.some((c) => c.includes('e2e-route.ts') && !classifies.includes(c))).toBe(false);
    expect(pushes()).toEqual([]);
    expect(status().state).toBe('needs-human');
  });
  it('a diff that adds test.skip: no commit, needs-human', () => {
    go({ diff: '+  test.skip(true, "later");\n' });
    expect(calls.some((c) => c.startsWith('git commit') && !c.includes('temporary commit'))).toBe(false);
    expect(status().results[0]?.reason).toContain('skip');
  });
  it('no progress: the same diff twice in a row stops that failure as needs-human after two rounds', () => {
    go({ rerunCode: 1 });
    expect(claudeCalls()).toHaveLength(2);
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human', rounds: 2 });
    expect(status().results[0]?.reason).toContain('no progress');
    expect(pushes()).toEqual([]);
  });
  it('no progress: the same error (read from the re-run JSON, numbers masked) stops it even when the diff changes', () => {
    go({ rerunCode: 1, varyDiff: true, rerunError: 'Error: Timeout 5000ms waiting for #menu' });
    expect(claudeCalls()).toHaveLength(2);
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human' });
  });
  it('no progress: A,B,A oscillation stops at the third round', () => {
    go({ rerunCode: 1, diffs: ['+  a();\n', '+  b();\n'] });
    expect(claudeCalls()).toHaveLength(3);
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human' });
  });
  it('no progress: a whitespace-only or comment-only change counts as the same diff', () => {
    go({ rerunCode: 1, diffs: ['+  a();\n', '+a();\n+// because\n'] });
    expect(claudeCalls()).toHaveLength(2);
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human' });
  });
  it('weak-fix rejection on round 2: a skip added later is needs-human, nothing committed', () => {
    go({ rerunCode: 1, diffs: ['+  a();\n', '+  test.skip(true, "later");\n'] });
    expect(claudeCalls()).toHaveLength(2);
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human' });
    expect(status().results[0]?.reason).toContain('skip');
    expect(calls.some((c) => c.startsWith('git commit') && !c.includes('temporary commit'))).toBe(false);
  });
  it('no progress carries across verify rounds: the same error after a red verify stops the failure', () => {
    go({ rerunRedOn: [1, 4], rerunError: 'Error: Timeout 1ms', verifyRed: [1], varyDiff: true });
    // round 1 red (E), round 2 green (fixed), verify 1 red, pass 2 round red with E again -> stuck
    expect(claudeCalls()).toHaveLength(3);
    expect(pushes()).toEqual([]);
  });
  it('red rounds with a new diff and a new error each time stop at the failure share of the spend cap, not at a round count', () => {
    go({ rerunCode: 1, varyDiff: true });
    expect(claudeCalls()).toHaveLength(PER_FAILURE_SPEND_CAP_USD / ROUND_BUDGET_USD);
    expect(status().results[0]).toMatchObject({ outcome: 'unfixed' });
    expect(status().results[0]?.reason).toContain('share of the night spend cap');
    expect(pushes()).toEqual([]);
  });
  it('the night spend cap is shared across failures: 4 stuck failures use 3 shares, the fourth never starts', () => {
    go({ rerunCode: 1, varyDiff: true, failures: 4 });
    expect(claudeCalls()).toHaveLength(NIGHT_SPEND_CAP_USD / ROUND_BUDGET_USD);
    expect(status().results.some((r) => r.reason.includes('night spend cap'))).toBe(true);
  });
  it('the spend cap and the failure share count across verify rounds', () => {
    go({ verifyRed: Array.from({ length: 40 }, (_, i) => i + 1), varyDiff: true });
    expect(claudeCalls()).toHaveLength(PER_FAILURE_SPEND_CAP_USD / ROUND_BUDGET_USD);
    expect(pushes()).toEqual([]);
    expect(kept()).toBe(true);
  });
  const spendFile = (): string => join(dir, 'gate', 'nightly-fix-spend.json');
  const day = (): string => localDay(NOON());
  const capRounds = NIGHT_SPEND_CAP_USD / ROUND_BUDGET_USD;
  it('a second run the same night continues the round count (status dir, keyed by the local date, written via rename)', () => {
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(spendFile(), JSON.stringify({ date: day(), rounds: capRounds - 2 }));
    go({ rerunCode: 1, varyDiff: true });
    expect(claudeCalls()).toHaveLength(2);
    expect(JSON.parse(readFileSync(spendFile(), 'utf8'))).toEqual({ date: day(), rounds: capRounds });
    expect(existsSync(`${spendFile()}.tmp`)).toBe(false);
  });
  it('an earlier spend file of an older date is ignored; a missing file is 0', () => {
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(spendFile(), JSON.stringify({ date: '2000-01-01', rounds: 99 }));
    go({ rerunCode: 1 });
    expect(claudeCalls()).toHaveLength(2);
    expect(readSpent(join(dir, 'nowhere'), day())).toEqual({ rounds: 0 });
  });
  it.each([
    ['a corrupt file', 'not json {'],
    ['a truncated file', '{"date":"2026-11-'],
    ['an empty file', ''],
    ['the wrong shape', '{"rounds":"3"}'],
    ['a future date', JSON.stringify({ date: '2999-01-01', rounds: 0 })],
  ])('%s fails closed: no claude round starts, the reason is reported', (_n, body) => {
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(spendFile(), body);
    go({ rerunCode: 1, varyDiff: true });
    expect(claudeCalls()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(status().results[0]?.reason).toContain('nightly-fix-spend.json');
    expect(status().results[0]?.reason).toContain('treating the night spend cap as reached');
  });
  it('branch names and the spend key use the local date of the night', () => {
    go({ rerunCode: 1 });
    expect(calls.some((c) => c.includes(`nightly-fix/${day()}`))).toBe(true);
  });
  it('a later needs-human on a failure that already has a fix commit is appended to the report', () => {
    go({ verifyRed: [1], claudeLater: { code: 0, stdout: 'TRIAGE: {"verdict":"needs-human","reason":"needs a human look"}', stderr: '' } });
    expect(claudeCalls()).toHaveLength(2);
    expect(status().results[0]?.reason).toContain('later pass: needs-human');
    expect(pushes()).toEqual([]);
  });
  it('a re-run that times out at 07:00 reports the hard stop, not a router failure', () => {
    go({ clock: new Date(2026, 10, 20, 5, 0, 0), rerunTimeoutMs: 125 * 60_000 });
    expect(status().results[0]?.reason).toContain('hard stop at 07:00');
    expect(status().results[0]?.reason).not.toContain('router exit');
  });
  it('a gate:commit that times out at 07:00 reports the hard stop, not a red gate; nothing pushed', () => {
    go({ clock: new Date(2026, 10, 20, 5, 50, 0), gateTimeoutMs: 80 * 60_000 });
    expect(status().blockers.join(' ')).toContain('hard stop at 07:00');
    expect(pushes()).toEqual([]);
    expect(status().state).not.toBe('fixed-pushed');
  });
  it('a failure re-entering a fix pass that ends flaky keeps its earlier fix as fixed (not orphaned in M); unverified means no push', () => {
    go({ verifyRed: [1], namesLater: '' });
    expect(claudeCalls()).toHaveLength(2);
    expect(pushes()).toEqual([]);
    expect(status().results[0]?.reason).toContain('not verified');
  });
  it('07:00 hard stop (injected clock): a round starts only with a claude round plus a re-run left, and no child timeout ends after 07:00', () => {
    go({ rerunCode: 1, varyDiff: true, clock: new Date(2026, 10, 20, 5, 0, 0), claudeMs: 25 * 60_000 });
    // starts 05:00, 05:25, 05:50, 06:15 (45 min left); 06:40 has only 20 min left: no round
    expect(claudeCalls()).toHaveLength(4);
    expect(status().results[0]).toMatchObject({ outcome: 'unfixed' });
    expect(status().results[0]?.reason).toContain('hard stop');
    expect(pushes()).toEqual([]);
    expect(timeoutEnds.length).toBeGreaterThan(4);
    const stop = new Date(2026, 10, 20, 7, 0, 0).getTime();
    for (const t of timeoutEnds) expect(t).toBeLessThanOrEqual(stop + 1000);
  });
  it('router exit 95 stops the loop', () => {
    go({ rerunCode: 95, failures: 2 });
    expect(claudeCalls()).toHaveLength(1);
    expect(status().results.map((r) => r.outcome)).toEqual(['unfixed', 'unfixed']);
    expect(status().blockers.join(' ')).toContain('router exit 95');
  });
  it.each([
    ['non-zero exit (retried once)', { code: 1 }, 2],
    ['a signal', { code: 0, signal: 'SIGKILL' }, 1],
    ['a timeout', { code: 0, timedOut: true }, 1],
  ])('claude failing (%s): stops, no flaky, no commit, no push', (_n, claude, want) => {
    go({ claude, failures: 2 });
    expect(claudeCalls()).toHaveLength(want);
    expect(status().results.map((r) => r.outcome)).toEqual(['unfixed', 'unfixed']);
    expect(calls.some((c) => c.startsWith('git commit') && !c.includes('temporary commit') || (c.includes('e2e-route.ts') && !classifies.includes(c)))).toBe(false);
    expect(pushes()).toEqual([]);
  });
  it('green with an empty diff is a flaky candidate in the report only: nothing committed or pushed', () => {
    go({ names: '', diff: '' });
    expect(status().results[0]).toMatchObject({ outcome: 'flaky' });
    expect(calls.some((c) => c.startsWith('git commit') && !c.includes('temporary commit'))).toBe(false);
    expect(pushes()).toEqual([]);
    expect(status().state).toBe('red-unfixed');
  });
  it('the agent moving HEAD fails the round', () => {
    go({ headMoves: true });
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human', reason: 'the agent moved HEAD' });
    expect(pushes()).toEqual([]);
  });
  it('a failing git commit records unfixed', () => {
    go({ commitCode: 1 });
    expect(status().results[0]).toMatchObject({ outcome: 'unfixed', reason: 'git commit failed' });
    expect(pushes()).toEqual([]);
  });
  it('many real reds (9) are no longer a broken night: one classify retry, then fix rounds, P0/P1 first', () => {
    go({ failures: 9 });
    expect(classifies).toHaveLength(1);
    expect(claudeCalls().length).toBeGreaterThan(0);
    expect(status().blockers.join(' ')).not.toContain('broken night');
  });
  it('the classify retry is one router call on the PC with every red spec, never the Mac', () => {
    go();
    expect(classifies).toHaveLength(1);
    expect(classifies[0]).toContain('e2e-route.ts run --pc -- tests/e2e/menu.spec.ts');
    expect(classifies[0]).not.toMatch(/--local|--mac/);
    expect(envs['classify']).toBeUndefined();
  });
  it('router exit 94 on the retry: unclassified, treated as real, no rounds, no push, reason recorded', () => {
    go({ classifyExit: 94 });
    expect(claudeCalls()).toEqual([]);
    expect(pushes()).toEqual([]);
    expect(status().results[0]).toMatchObject({ outcome: 'needs-human' });
    expect(status().results[0]?.reason).toContain('router exit 94');
  });
  it('all reds pass on the retry: flaky-on-retry with a proposed known-red entry, clean-night push of the tested sha', () => {
    go({ failures: 2, classifyPass: ['opens', 'opens 1'] });
    expect(claudeCalls()).toEqual([]);
    expect(status().results.map((r) => r.outcome)).toEqual(['flaky', 'flaky']);
    expect(status().results[0]?.reason).toContain('titleIncludes');
    expect(pushes()).toEqual([`git push origin ${SHA}:main`]); // the clean night pushes the tested sha once, plain
    expect(pushes().some((c) => /--force|\s-f(\s|$)|\+/.test(c))).toBe(false);
  });
  it('builds the fix worktree on the tested sha, not origin/main', () => {
    go();
    expect(calls.some((c) => c.startsWith('git worktree add -B nightly-fix/2026-11-20') && c.endsWith(` ${SHA}`))).toBe(true);
    expect(calls.some((c) => /worktree add .* origin\/main$/.test(c))).toBe(false);
  });
  it('skips a sha that was already handled', () => {
    writeRed();
    writeFileSync(join(dir, 'gate', 'nightly-fix-status.json'), JSON.stringify({ schema: 1, state: 'red-unfixed', sha: SHA, finishedAt: 'x', pushed: false, results: [], blockers: [] }));
    expect(fix(deps(), false)).toBe(0);
    expect(out).toContain('already handled');
    expect(calls).toEqual([]);
  });
  it('run --resume-night takes up tonight\'s unpushed sha instead of calling it handled (05:00 slot)', () => {
    writeRed();
    writeFileSync(join(dir, 'gate', 'nightly-fix-status.json'), JSON.stringify({ schema: 1, state: 'red-unfixed', sha: SHA, finishedAt: new Date(2026, 10, 20, 11, 0, 0).toISOString(), pushed: false, results: [{ file: 'tests/e2e/menu.spec.ts', title: 't', outcome: 'unfixed', rounds: 1, reason: 'r' }], blockers: ['hard stop'] }));
    main(['run', '--resume-night'], deps());
    expect(out).not.toContain('already handled');
    expect(calls.some((c) => c.startsWith('git worktree add'))).toBe(true);
    resetCalls();
    main(['run'], deps());
    expect(out).toContain('already handled');
  });
  it('retries a sha whose earlier run only failed to prepare the worktree', () => {
    writeRed();
    writeFileSync(join(dir, 'gate', 'nightly-fix-status.json'), JSON.stringify({ schema: 1, state: 'red-unfixed', sha: SHA, finishedAt: 'x', pushed: false, results: [], blockers: ['could not prepare the fix worktree: pnpm install exit 1'] }));
    fix(deps(), false);
    expect(out).not.toContain('already handled');
    expect(calls.some((c) => c.startsWith('git worktree add'))).toBe(true);
  });
  it('skips a status that this run did not collect', () => {
    writeRed();
    expect(fix(deps(), false, { notBefore: new Date(2026, 10, 21, 2, 0, 0).toISOString() })).toBe(0);
    expect(out).toContain('not collected by this run');
    expect(calls).toEqual([]);
  });
  it('one run at a time: a held lock launches nothing', () => {
    writeRed();
    writeFileSync(join(dir, 'gate', 'nightly-fix.lock'), 'x');
    expect(fix(deps(), false)).toBe(0);
    expect(out).toContain('lock');
    expect(calls).toEqual([]);
  });
  it('an exception writes a needs-human status and frees the lock', () => {
    writeRed();
    const d = deps();
    expect(fix({ ...d, run: () => { throw new Error('boom from /Users/bob/x'); } }, false)).toBe(1);
    expect(status().state).toBe('needs-human');
    expect(status().blockers.join(' ')).not.toContain('/Users/bob');
    expect(existsSync(join(dir, 'gate', 'nightly-fix.lock'))).toBe(false);
  });

  describe('collect-and-fix at 01:00', () => {
    const night = (): Date => new Date(2026, 10, 20, 2, 0, 0);
    const submitted = (): void => {
      mkdirSync(join(dir, 'gate'), { recursive: true });
      writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 19, 23, 0, 0).toISOString())));
    };
    const collectAttaches = (): string[] => calls.filter((c) => c.includes('--pc-attach raw-1'));
    it('waits 20 min and retries while the PC is busy, then fixes once the run is collected', () => {
      submitted();
      setClock(night());
      expect(main(['collect-and-fix'], deps({ clock: night(), collectCodes: [95, 95, 1] }))).toBe(0);
      expect(collectAttaches()).toHaveLength(3);
      expect(lockSeen).toEqual([true, true, true]); // the lock covers the collect wait
      expect(sleeps).toEqual([20 * 60_000, 20 * 60_000]);
      expect(out).toContain('retrying in 20 min');
      expect(claudeCalls()).toHaveLength(1);
      expect(fullRunCalls()).toEqual([]); // the diff stays inside the re-run spec
      expect(status().state).toBe('fixed-pushed');
    });
    it('keeps retrying until 04:30, then gives up without a fix round (no skip-the-night crash)', () => {
      submitted();
      setClock(night());
      expect(main(['collect-and-fix'], deps({ clock: night(), collectCodes: [95] }))).toBe(0);
      expect(collectAttaches()).toHaveLength(8);
      expect(clock.getTime()).toBeLessThanOrEqual(new Date(2026, 10, 20, 4, 30, 0).getTime());
      expect(claudeCalls()).toEqual([]);
      expect(pushes()).toEqual([]);
    });
    it('a finished green run needs no retry and no fix', () => {
      submitted();
      setClock(night());
      expect(main(['collect-and-fix'], deps({ clock: night(), collectCodes: [0] }))).toBe(0);
      expect(sleeps).toEqual([]);
      expect(claudeCalls()).toEqual([]);
    });
    it('dry run collects nothing and sleeps never', () => {
      submitted();
      expect(main(['collect-and-fix', '--dry-run'], deps({ clock: night() }))).toBe(0);
      expect(sleeps).toEqual([]);
      expect(calls).toEqual([]);
    });
  });

  describe('collect-and-fix exception', () => {
    it('an exception in collect writes a needs-human status with a redacted error and returns 1', () => {
      const d = deps();
      mkdirSync(join(dir, 'gate'), { recursive: true });
      writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', 's')));
      expect(main(['collect-and-fix'], { ...d, run: () => { throw new Error('boom from /Users/bob/x'); } })).toBe(1);
      expect(status().state).toBe('needs-human');
      expect(status().blockers.join(' ')).not.toContain('/Users/bob');
      expect(existsSync(join(dir, 'gate', 'nightly-fix.lock'))).toBe(false);
    });
  });

  describe('09:00 morning report', () => {
    it('writes a read-only report from the nightly and fix status, and notes a live lock', () => {
      writeRed();
      writeFileSync(join(dir, 'gate', 'nightly-fix.lock'), 'x');
      expect(report(deps())).toBe(0);
      const md = readFileSync(join(dir, 'gate', 'nightly-morning-report.md'), 'utf8');
      expect(md).toContain('RED');
      expect(md).toContain('may still be running');
      expect(calls).toEqual([]);
    });
    it('a corrupt or wrong-schema fix status is named in the report, never silent', () => {
      writeRed();
      for (const body of ['{not json', JSON.stringify({ schema: 2 })]) {
        writeFileSync(join(dir, 'gate', 'nightly-fix-status.json'), body);
        const lines: string[] = [];
        expect(report({ ...deps(), out: (l: string) => { lines.push(l); } })).toBe(0);
        const md = readFileSync(join(dir, 'gate', 'nightly-morning-report.md'), 'utf8');
        expect(md).toContain('FIX STATUS UNREADABLE');
        expect(md).toContain('nightly-fix-status.json');
        expect(lines.join('')).toContain('FIX STATUS UNREADABLE');
      }
    });
    it('exists even with no status at all', () => {
      expect(main(['report'], deps())).toBe(0);
      expect(readFileSync(join(dir, 'gate', 'nightly-morning-report.md'), 'utf8')).toContain('no status recorded');
    });
  });
});
