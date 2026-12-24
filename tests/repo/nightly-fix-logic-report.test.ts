import { describe, expect, it } from 'vitest';
import { describeFix, errorTail, finalState, mergeSubject, morningReport, slug } from '../../tools/ci/nightly-fix-logic-report';
import type { FailureResult, FixStatus, Outcome } from '../../tools/ci/nightly-fix-logic-types';
import { describeStatus, findDoneIdea, makeFixedBy, type DoneIdea, type NightlyStatus } from '../../tools/ci/nightly-status';
import type { PushStatus } from '../../tools/ci/nightly-push';

const res = (outcome: Outcome, over: Partial<FailureResult> = {}): FailureResult => ({ file: 'a.spec.ts', title: 'does a thing', outcome, rounds: 1, reason: 'why', ...over });
const fix = (over: Partial<FixStatus> = {}): FixStatus => ({ schema: 1, state: 'red-unfixed', sha: 'abcdef1234567', finishedAt: '2026-11-29T03:00:00Z', pushed: false, results: [], blockers: [], ...over });
const push = (over: Partial<PushStatus> = {}): PushStatus => ({ schema: 1, verdict: 'green', sha: 'abcdef1234567', pushed: false, blockers: [], finishedAt: '2026-11-29T03:00:00Z', ...over });
const night = (over: Partial<NightlyStatus> = {}): NightlyStatus => ({
  schema: 1, state: 'red', sha: 'abcdef1234567', rawId: 'r', startedAt: '2026-11-29T01:00:00Z', finishedAt: '2026-11-29T02:00:00Z',
  exit: 1, ranOn: 'pc', failed: [], flaky: [], unrecorded: [], reason: 'x', ...over,
});
const NOW = Date.parse('2026-11-29T05:00:00Z');

describe('finalState', () => {
  it('needs-human wins over everything', () => {
    expect(finalState([res('fixed'), res('needs-human')], true)).toBe('needs-human');
  });
  it('fixed-pushed only when pushed and all fixed, flaky or p2-record', () => {
    expect(finalState([res('fixed'), res('flaky'), res('p2-record')], true)).toBe('fixed-pushed');
    expect(finalState([res('fixed')], false)).toBe('red-unfixed');
    expect(finalState([res('fixed'), res('unfixed')], true)).toBe('red-unfixed');
  });
  it('empty results with a push count as fixed-pushed', () => {
    expect(finalState([], true)).toBe('fixed-pushed');
  });
});

describe('names', () => {
  it('mergeSubject', () => {
    expect(mergeSubject('x')).toBe('Merge x (nightly-fix)');
  });
  it('slug lowercases, dashes, trims and truncates at 40', () => {
    expect(slug('  Hello, World!! ')).toBe('hello-world');
    expect(slug('a'.repeat(60))).toBe('a'.repeat(40));
    expect(slug('!!!')).toBe('test');
  });
});

describe('errorTail', () => {
  it('keeps the last 3 non-empty trimmed lines, each cut to 160', () => {
    expect(errorTail('a\n\n  b  \nc\nd\n')).toEqual(['b', 'c', 'd']);
    expect(errorTail('x'.repeat(200))[0]).toHaveLength(160);
    expect(errorTail('')).toEqual([]);
  });
});

describe('describeFix', () => {
  it('is empty without a status', () => {
    expect(describeFix(undefined)).toEqual([]);
  });
  it('headline marks pushed and shortens the sha', () => {
    expect(describeFix(fix({ pushed: true }))[0]).toBe('nightly fix: red-unfixed (pushed) for abcdef1 at 2026-11-29T03:00:00Z');
    expect(describeFix(fix())[0]).toBe('nightly fix: red-unfixed for abcdef1 at 2026-11-29T03:00:00Z');
  });
  it('renders rows, classes, and the right Do next per outcome', () => {
    const out = describeFix(fix({
      keptBranch: 'kept/x', blockers: ['no net'],
      results: [
        res('flaky', { title: 'fl|aky', tier: 'P1' }),
        res('p2-record', { title: 'p2' }),
        res('unfixed', { file: 'tests/e2e/b.spec.ts', title: 'real', errorTail: ['e1', 'e2'] }),
        res('fixed', { title: 'done' }),
      ],
    })).join('\n');
    expect(out).toContain('| tests/e2e/a.spec.ts | fl/aky | P1 | flaky-on-retry | 1 | flaky | why |');
    expect(out).toContain('| P2 | 1 | p2-record |');
    expect(out).toContain('| real | ? | real | 1 | unfixed | e1 / e2 |');
    expect(out).toContain('  - fl|aky: add to known-red.json: {"file":"tests/e2e/a.spec.ts","titleIncludes":"fl|aky","tier":"P1","firstSeen":"2026-11-29"');
    expect(out).toContain('"tier":"P2"');
    expect(out).toContain('  - real: corepack pnpm e2e -- tests/e2e/b.spec.ts');
    expect(out).not.toContain('  - done:');
    expect(out).toContain('fixes kept locally on branch kept/x (git log kept/x)');
    expect(out).toContain('  blocked: no net');
  });
});

describe('morningReport', () => {
  it('no status at all', () => {
    const o = morningReport({ status: undefined, fix: undefined, push: undefined, nowMs: NOW });
    expect(o[0]).toBe('NOT PUSHED: no nightly status recorded');
    expect(o.at(-1)).toBe('untested local commits on main: 0');
  });
  it('pushed headline from the push status', () => {
    const o = morningReport({ status: night(), fix: undefined, push: push({ pushed: true }), nowMs: NOW });
    expect(o[0]).toBe('PUSHED abcdef1 to origin/main');
  });
  it('pushed headline from the fix status prefers pushedSha', () => {
    const o = morningReport({ status: night(), fix: fix({ pushed: true, pushedSha: '9999999aaaa' }), push: undefined, nowMs: NOW });
    expect(o[0]).toBe('PUSHED 9999999 to origin/main');
  });
  it('ignores fix and push statuses of another sha', () => {
    const o = morningReport({ status: night(), fix: fix({ sha: 'other', pushed: true }), push: push({ sha: 'other', pushed: true }), nowMs: NOW });
    expect(o[0]).toBe('NOT PUSHED: red night, nothing classified yet');
  });
  it('NOT PUSHED reasons: push blocker, fix blocker, fix state, passing night', () => {
    expect(morningReport({ status: night(), fix: fix({ blockers: ['fb'] }), push: push({ blockers: ['pb'] }), nowMs: NOW })[0]).toBe('NOT PUSHED: pb');
    expect(morningReport({ status: night(), fix: fix({ blockers: ['fb'] }), push: undefined, nowMs: NOW })[0]).toBe('NOT PUSHED: fb');
    expect(morningReport({ status: night(), fix: fix(), push: undefined, nowMs: NOW })[0]).toBe('NOT PUSHED: fix loop ended red-unfixed');
    expect(morningReport({ status: night({ state: 'pass' }), fix: undefined, push: undefined, nowMs: NOW })[0]).toBe('NOT PUSHED: nightly e2e is pass');
  });
  it('a claude auth blocker adds a PREFLIGHT BLOCKER line when it is not the headline', () => {
    const o = morningReport({ status: night(), fix: fix({ blockers: ['claude not authenticated: x'] }), push: push({ blockers: ['pb'] }), nowMs: NOW });
    expect(o).toContain('PREFLIGHT BLOCKER: claude not authenticated: x');
    const same = morningReport({ status: night(), fix: fix({ blockers: ['claude not authenticated: x'] }), push: undefined, nowMs: NOW });
    expect(same.filter((l) => l.startsWith('PREFLIGHT BLOCKER'))).toEqual([]);
  });
  it('lists unclassified reds when there is no fix status', () => {
    const o = morningReport({ status: night({ unrecorded: [{ file: 'u.spec.ts', title: 'unk' }] }), fix: undefined, push: undefined, nowMs: NOW }).join('\n');
    expect(o).toContain('| tests/e2e/u.spec.ts | unk | ? | unclassified | 0 | none | - |');
    expect(o).toContain('  - unk: corepack pnpm e2e -- tests/e2e/u.spec.ts');
  });
  it('shows the gate tail, extra push blockers and the untested count', () => {
    const o = morningReport({ status: night(), fix: undefined, push: push({ blockers: ['b1', 'b2'], gateTail: ['g1', 'g2'], untestedLocal: 4 }), nowMs: NOW });
    expect(o).toContain('gate:commit red, last 2 lines:');
    expect(o).toContain('  | g1');
    expect(o).toContain('  - b2');
    expect(o).not.toContain('  - b1');
    expect(o.at(-1)).toBe('untested local commits on main: 4');
  });
});

describe('morningReport fixed-by line fill', () => {
  const T = 'does the x thing';
  const ideas: DoneIdea[] = [{ slug: 'd', sha: 'abc1234', mergedAt: '2026-11-29T04:00:00Z', text: 'red at x.spec.ts:14 closed' }];
  const run = (results: FailureResult[], unrecorded: NightlyStatus['unrecorded']): string => morningReport({
    status: night({ unrecorded }), fix: fix({ results }), push: undefined, nowMs: NOW, fixedBy: makeFixedBy(ideas, '2026-11-29T02:00:00Z'),
  }).join('\n');
  it('uses the unrecorded line so a spec:line done idea beats the known-red line', () => {
    const o = run([res('flaky', { file: 'tests/e2e/x.spec.ts', title: T })], [{ file: 'x.spec.ts', line: 14, title: T }]);
    expect(o).toContain(`  - ${T}: fixed on main by ideas/done/d.md`);
    expect(o).not.toContain('add to known-red.json');
  });
  it('lists an unrecorded red that has no fix row', () => {
    const o = run([res('flaky', { file: 'tests/e2e/x.spec.ts', title: T })], [{ file: 'x.spec.ts', line: 14, title: T }, { file: 'y.spec.ts', line: 87, title: 'other' }]);
    expect(o).toContain('  - other: corepack pnpm e2e -- tests/e2e/y.spec.ts');
  });
  it('still prints known-red.json for a flaky row no done idea cites', () => {
    const o = run([res('flaky', { file: 'tests/e2e/z.spec.ts', title: 'zz' })], [{ file: 'z.spec.ts', line: 3, title: 'zz' }]);
    expect(o).toContain('add to known-red.json');
  });
});

describe('morningReport otherErrors', () => {
  it('prints the other errors kept by dedupe in the Do next line', () => {
    const t = { file: 'menu.spec.ts', title: 'opens', line: 4, error: 'first boom', otherErrors: ['second boom'] };
    const lines = morningReport({ status: night({ failed: [t], unrecorded: [t] }), fix: undefined, push: undefined, nowMs: NOW });
    expect(lines.slice(lines.indexOf('Do next:')).join('\n')).toContain('first error: first boom (+1 other error: second boom))');
  });
});

describe('reds already fixed by a done idea', () => {
  const idea = (over: Partial<DoneIdea> = {}): DoneIdea => ({
    slug: 'nightly-red-x', sha: 'c0ffee1', mergedAt: '2026-11-29T03:00:00Z',
    text: 'Nightly red: `tests/e2e/a.spec.ts:5`, title "fl|aky one".', ...over,
  });
  const ref = { file: 'a.spec.ts', title: 'fl|aky one', line: 5 };
  const runAt = '2026-11-29T02:00:00Z';

  it('findDoneIdea matches a newer idea by file:line or by title, not an older or unrelated one', () => {
    expect(findDoneIdea(ref, [idea()], runAt)).toEqual({ slug: 'nightly-red-x', sha: 'c0ffee1' });
    expect(findDoneIdea({ ...ref, line: undefined }, [idea()], runAt)?.slug).toBe('nightly-red-x');
    expect(findDoneIdea({ ...ref, title: 'other' }, [idea()], runAt)?.slug).toBe('nightly-red-x'); // by line
    expect(findDoneIdea({ ...ref, title: 'other', line: 9 }, [idea()], runAt)).toBeUndefined();
    expect(findDoneIdea(ref, [], runAt)).toBeUndefined();
    expect(findDoneIdea(ref, [idea({ mergedAt: '2026-11-29T01:00:00Z' })], runAt)).toBeUndefined();
    expect(findDoneIdea(ref, [idea({ text: 'tests/e2e/b.spec.ts:5 "fl|aky one"' })], runAt)).toBeUndefined();
  });

  it('describeStatus labels a fixed red and drops it from the not-recorded count', () => {
    const t = { file: 'a.spec.ts', title: 'fl|aky one', line: 5 };
    const s = night({ failed: [t], unrecorded: [t], counts: { total: 10, passed: 9, failed: 1, flaky: 0, skipped: 0, knownRed: 0 } });
    const fixed = describeStatus(s, NOW, undefined, makeFixedBy([idea()], runAt)).join('\n');
    expect(fixed).toContain('0 not recorded as known-red');
    expect(fixed).toContain('[fixed] a.spec.ts:5: fl|aky one (fixed on main by ideas/done/nightly-red-x.md (commit c0ffee1), awaiting a green run)');
    expect(fixed).not.toContain('brief:');
    const plain = describeStatus(s, NOW, undefined, makeFixedBy([], runAt)).join('\n');
    expect(plain).toContain('1 not recorded as known-red');
    expect(plain).toContain('[NEW]');
  });

  it('describeFix and the unclassified Do next say fixed instead of add to known-red', () => {
    const f = fix({ results: [res('flaky', { file: 'tests/e2e/a.spec.ts', title: 'fl|aky one' })] });
    const withIdea = describeFix(f, makeFixedBy([idea()], runAt)).join('\n');
    expect(withIdea).toContain('  - fl|aky one: fixed on main by ideas/done/nightly-red-x.md (commit c0ffee1), awaiting a green run');
    expect(withIdea).not.toContain('add to known-red.json');
    expect(describeFix(f, makeFixedBy([idea({ mergedAt: '2026-11-28T00:00:00Z' })], runAt)).join('\n')).toContain('add to known-red.json');

    const t = { file: 'a.spec.ts', title: 'fl|aky one', line: 5 };
    const m = morningReport({ status: night({ failed: [t], unrecorded: [t] }), fix: undefined, push: undefined, nowMs: NOW, fixedBy: makeFixedBy([idea()], runAt) }).join('\n');
    expect(m).toContain('  - fl|aky one: fixed on main by ideas/done/nightly-red-x.md');
    expect(m).not.toContain('corepack pnpm e2e -- tests/e2e/a.spec.ts');
  });
  it('names the pushed sha when the tip went out instead of the e2e-tested commit, and does not call its commits local', () => {
    const o = morningReport({ status: night({ state: 'pass' }), fix: undefined, push: push({ pushed: true, pushedSha: '939126c1234567', untestedLocal: 85 }), nowMs: NOW });
    expect(o[0]).toBe('PUSHED 939126c to origin/main');
    expect(o.at(-1)).toBe('commits pushed without a full e2e run: 85');
  });
});
