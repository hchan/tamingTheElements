import { describe, expect, it } from 'vitest';
import {
  countPreviewExited,
  appendHistory,
  briefLine,
  describeStatus,
  exitReason,
  finishStatus,
  isStale,
  notRunStatus,
  parseRawId,
  parseResults,
  reconcileStatus,
  type NightlyStatus,
  pendingStatus,
  NIGHTLY_HOST,
  stateFromExit,
  unrecordedFailures,
  validateStatus,
  summaryLine,
  formatDuration,
  prevTotalFromHistory,
  HISTORY_MAX,
  prepReasonLines,
  makeTouchedSince,
  verdictLine,
  staleRedNote,
  precheckTestFiles,
  precheckRerunLine,
} from '../../tools/ci/nightly-status';

import { morningReport, type FixStatus } from '../../tools/ci/nightly-fix-logic';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const spec = (file: string, title: string, ...statuses: string[]) => ({ title, file, tests: statuses.map((status) => ({ status })) });
const json = (specs: ReturnType<typeof spec>[]) => ({ suites: [{ title: 'x.spec.ts', file: 'x.spec.ts', specs: specs.slice(0, 1), suites: [{ title: 'inner', specs: specs.slice(1) }] }] });

describe('parseResults', () => {
  it('reads green, red and flaky specs (nested suites)', () => {
    const r = parseResults(json([spec('a.spec.ts', 'ok', 'expected'), spec('b.spec.ts', 'bad', 'unexpected'), spec('c.spec.ts', 'wobbly', 'flaky'), spec('d.spec.ts', 'skip', 'skipped')]));
    expect(r.passed).toBe(1);
    expect(r.failed).toEqual([{ file: 'b.spec.ts', title: 'inner > bad' }]);
    expect(r.flaky).toEqual([{ file: 'c.spec.ts', title: 'inner > wobbly' }]);
  });
  it('lists every failed test: one entry per test of a spec, and the status list adds up to the failed count (c4cabb0)', () => {
    const viewports = ['800x600', '1024x768', '1280x720'].map((v) => ({ title: `viewport ${v}`, specs: [spec('r.spec.ts', 'fits', 'unexpected')] }));
    const root = { suites: [{ title: 'r.spec.ts', file: 'r.spec.ts', suites: viewports }, { title: 'w.spec.ts', file: 'w.spec.ts', specs: [spec('w.spec.ts', 'help', 'unexpected', 'unexpected', 'expected')] }] };
    const r = parseResults(root);
    expect(r.failed).toHaveLength(5);
    expect(r.passed).toBe(1);
    const s = finishStatus(pendingStatus(SHA, 'raw-1', '2026-11-29T06:00:00Z'), 1, r, [], '2026-11-29T08:00:00Z', 'pc');
    expect(s.counts?.failed).toBe(5);
    expect(s.failed.reduce((n, t) => n + (t.times ?? 1), 0)).toBe(5);
    expect(describeStatus(s, Date.parse('2026-11-29T09:00:00Z')).join('\n')).not.toContain('list is incomplete');
  });
  it('tolerates garbage', () => {
    expect(parseResults(null)).toEqual({ passed: 0, failed: [], flaky: [], skipped: 0 });
    expect(parseResults({ suites: 3 }).passed).toBe(0);
  });
});

describe('known-red matching', () => {
  const failed = [
    { file: 'online-versus.spec.ts', title: 'can connect through the Online Versus screen (arcade)' },
    { file: 'other.spec.ts', title: 'can connect through the Online Versus screen' },
  ];
  it('matches by file and title substring only', () => {
    expect(unrecordedFailures(failed, [{ file: 'online-versus.spec.ts', titleIncludes: 'connect through the Online Versus' }])).toEqual([failed[1]]);
    expect(unrecordedFailures(failed, [])).toEqual(failed);
  });
  it('accepts the tests/e2e/ form of the known-red file (Playwright reports it relative to testDir)', () => {
    expect(unrecordedFailures(failed, [{ file: 'tests/e2e/online-versus.spec.ts', titleIncludes: 'connect through the Online Versus' }])).toEqual([failed[1]]);
  });
});

describe('states', () => {
  it('only exit 0 or 1 with results can be pass or red', () => {
    expect(stateFromExit(0, true)).toBe('pass');
    expect(stateFromExit(1, true)).toBe('red');
    expect(stateFromExit(0, false)).toBe('not-run');
    for (const c of [89, 93, 94, 95, 96, 97, 130, 2]) {
      expect(stateFromExit(c, true)).toBe('not-run');
      expect(stateFromExit(c, false)).toBe('not-run');
      expect(exitReason(c)).toMatch(/^(run was not routed to the PC|PC job lost|PC unreachable|PC busy|PC refused the job|PC not set up|cancelled|router exit 2)$/);
    }
  });
  it('finishStatus records red with unrecorded split and never passes without results', () => {
    const prev = pendingStatus(SHA, 'raw-1', '2026-11-19T22:00:00Z');
    const res = { passed: 5, failed: [{ file: 'a', title: 'x' }, { file: 'b', title: 'y' }], flaky: [] };
    const red = finishStatus(prev, 1, res, [{ file: 'a', titleIncludes: 'x' }], '2026-11-20T06:00:00Z', 'PC');
    expect(red.state).toBe('red');
    expect(red.unrecorded).toEqual([{ file: 'b', title: 'y' }]);
    const lost = finishStatus(prev, 93, undefined, [], '2026-11-20T06:00:00Z', '');
    expect(lost.state).toBe('not-run');
    expect(lost.reason).toBe('PC job lost');
    expect(finishStatus(prev, 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC').state).toBe('pass');
  });
});

describe('staleness and text', () => {
  const t0 = Date.parse('2026-11-19T07:00:00Z');
  const pass = { ...pendingStatus(SHA, 'raw-1', '2026-11-19T00:00:00Z'), state: 'pass' as const, finishedAt: '2026-11-19T07:00:00Z' };
  it('is stale after 36 h', () => {
    expect(isStale(pass, t0 + 35 * 3600_000)).toBe(false);
    expect(isStale(pass, t0 + 37 * 3600_000)).toBe(true);
    expect(isStale({ ...pass, finishedAt: 'nonsense' }, t0)).toBe(true);
  });
  it('warns for missing, not-run and stale; lists red tests', () => {
    expect(describeStatus(undefined, t0).join('\n')).toContain('not-run');
    expect(describeStatus(notRunStatus(SHA, 's', '2026-11-19T07:00:00Z', 94, 'PC unreachable'), t0).join('\n')).toContain('PC unreachable');
    expect(describeStatus(pass, t0 + 40 * 3600_000).join('\n')).toContain('STALE');
    const red = { ...pass, state: 'red' as const, failed: [{ file: 'a.spec.ts', title: 't' }], unrecorded: [{ file: 'a.spec.ts', title: 't' }] };
    expect(describeStatus(red, t0).join('\n')).toContain('a.spec.ts: t');
  });
});

describe('misc', () => {
  it('parses a raw id and validates status files', () => {
    expect(parseRawId('queued raw-20261119-230000-full-ab12 in cpu-full')).toBe('raw-20261119-230000-full-ab12');
    expect(parseRawId('nothing')).toBeUndefined();
    expect(validateStatus(pendingStatus(SHA, 'raw-1', 's'))).toMatchObject({ schema: 1, state: 'pending' });
    expect(validateStatus({ schema: 1 })).toBeUndefined();
    expect(validateStatus('x')).toBeUndefined();
  });
  it('trims history', () => {
    let h: string[] = [];
    for (let i = 0; i < HISTORY_MAX + 5; i++) h = appendHistory(h, pendingStatus(SHA, `raw-${String(i)}`, 's'));
    expect(h).toHaveLength(HISTORY_MAX);
    expect(h[h.length - 1]).toContain(`raw-${String(HISTORY_MAX + 4)}`);
  });
});

describe('failed list covers every failed test', () => {
  const t = (title: string): unknown => ({ title, file: 'w.spec.ts', tests: [{ status: 'unexpected' }] });
  const report = { suites: [{ title: 'w.spec.ts', file: 'w.spec.ts', suites: [{ title: 'rain', specs: [t('shows help')] }, { title: 'snow', specs: [t('shows help')] }] }] };
  it('keeps the same spec title under two describes as two entries', () => {
    const r = parseResults(report);
    expect(r.failed.map((f) => f.title)).toEqual(['rain > shows help', 'snow > shows help']);
    const s = finishStatus(pendingStatus(SHA, 'r', '2026-11-19T22:00:00Z'), 1, r, [], '2026-11-19T23:00:00Z', 'PC', undefined);
    expect(s.failed).toHaveLength(s.counts?.failed ?? -1);
  });
});

describe('nightly report lists every failure (counts agree with the list)', () => {
  it('collapsed repeats keep their multiplicity and each line carries its known-red status', () => {
    const rep = { file: 'responsive.spec.ts', title: 'fits' };
    const failed = [...Array.from({ length: 8 }, () => rep), { file: 'w.spec.ts', title: 'sky' }];
    const st = finishStatus(pendingStatus(SHA, 'raw-1', '2026-11-29T06:00:00Z'), 1, { passed: 1, failed, flaky: [] }, [{ file: 'tests/e2e/w.spec.ts', titleIncludes: 'sky' }], '2026-11-29T07:00:00Z', 'PC');
    const out = describeStatus(st, Date.parse('2026-11-29T08:00:00Z'));
    expect(out[0]).toContain('9 failed in 2 listed specs, 8 not recorded as known-red');
    expect(out.join('\n')).toContain('[NEW] responsive.spec.ts: fits (x8)');
    expect(out.join('\n')).toContain('[known-red] w.spec.ts: sky');
    expect(out.join('\n')).not.toContain('WARNING: 9 failures counted');
  });
  it('warns when the list is shorter than the counts', () => {
    const st = { ...finishStatus(pendingStatus(SHA, 'raw-1', 's'), 1, { passed: 0, failed: [{ file: 'a', title: 'x' }], flaky: [] }, [], 'f', 'PC'), counts: { total: 9, passed: 0, failed: 9, flaky: 0, skipped: 0, knownRed: 0 } };
    expect(describeStatus(st, 0).join('\n')).toContain('WARNING: 9 failures counted but 1 listed');
  });
});

describe('duration and counts', () => {
  const prev = pendingStatus(SHA, 'raw-1', '2026-11-19T22:00:00Z');
  const res = { passed: 1465, failed: [{ file: 'a', title: 'x' }, { file: 'b', title: 'y' }, { file: 'c', title: 'z' }], flaky: Array.from({ length: 9 }, (_, i) => ({ file: 'f', title: String(i) })), skipped: 3 };
  const known = [{ file: 'a', titleIncludes: 'x' }, { file: 'b', titleIncludes: 'y' }];
  it('reads stats.skipped from the Playwright JSON', () => {
    expect(parseResults({ stats: { skipped: 4 }, suites: [] }).skipped).toBe(4);
  });
  it('records duration, counts and the one-line summary', () => {
    const s = finishStatus(prev, 1, res, known, '2026-11-20T01:12:00Z', 'PC', 1480);
    expect(s.durationMs).toBe(3 * 3600_000 + 12 * 60_000);
    expect(s.counts).toEqual({ total: 1480, passed: 1465, failed: 3, flaky: 9, skipped: 3, knownRed: 2 });
    expect(summaryLine({ ...s, durationMs: 72 * 60_000 })).toBe('full e2e: 1h12m, 1480 tests: 1465 passed, 3 failed (2 known-red), 9 flaky, 3 skipped (prev 1480)');
    expect(describeStatus(s, Date.parse('2026-11-20T02:00:00Z')).join('\n')).toContain('1480 tests');
  });
  it('warns when fewer specs ran than the previous run', () => {
    const s = finishStatus(prev, 0, { passed: 10, failed: [], flaky: [], skipped: 0 }, [], '2026-11-19T23:00:00Z', 'PC', 20);
    expect(describeStatus(s, Date.parse('2026-11-19T23:30:00Z')).join('\n')).toContain('fewer than the previous run (20)');
    expect(describeStatus(s, Date.parse('2026-11-19T23:30:00Z')).join('\n')).toContain('closed known-red entry also drops its file');
    expect(describeStatus(s, Date.parse('2026-11-19T23:30:00Z')).join('\n')).toContain('a trim merged tests inside a spec (legit): diff `playwright test --list');
  });
  it('formats durations and reads the previous total from history', () => {
    expect(formatDuration(72 * 60_000)).toBe('1h12m');
    expect(formatDuration(200_000)).toBe('3m20s');
    const withCounts = finishStatus(prev, 0, { passed: 7, failed: [], flaky: [], skipped: 0 }, [], '2026-11-19T23:00:00Z', 'PC');
    expect(prevTotalFromHistory(['garbage', JSON.stringify(withCounts), JSON.stringify(prev)])).toBe(7);
    expect(prevTotalFromHistory([])).toBeUndefined();
  });
  it('stays backward compatible: schema 1 without the new fields validates; bad types do not', () => {
    expect(validateStatus(prev)).toMatchObject({ schema: 1, state: prev.state });
    expect(validateStatus({ ...prev, durationMs: 'x' })).toBeUndefined();
    expect(validateStatus({ ...prev, counts: { total: 1 } })).toBeUndefined();
    expect(summaryLine(prev)).toBeUndefined();
  });
});

describe('countPreviewExited', () => {
  it('counts preview EXITED and gave up lines across logs', () => {
    const a = 'x\npreview EXITED unexpectedly after 1 s: code 1\npreview EXITED unexpectedly after 2 s: code 1\n';
    expect(countPreviewExited([a, 'gave up: too many (3 restarts)\n'])).toBe(3);
    expect(countPreviewExited([])).toBe(0);
  });
});

describe('touched since (stale unrecorded reds)', () => {
  const red = {
    ...pendingStatus(SHA, 'raw-1', '2026-11-19T00:00:00Z'),
    state: 'red' as const,
    finishedAt: '2026-11-19T07:00:00Z',
    failed: [{ file: 'weather-d5-help.spec.ts', title: 'a' }, { file: 'other.spec.ts', title: 'b' }],
    unrecorded: [{ file: 'weather-d5-help.spec.ts', title: 'a' }, { file: 'other.spec.ts', title: 'b' }],
  };
  const now = Date.parse('2026-11-19T09:00:00Z');
  it('makeTouchedSince asks git log <sha>..main for the spec path and returns the newest short sha', () => {
    const calls: string[][] = [];
    const f = makeTouchedSince((args) => {
      calls.push([...args]);
      return args.includes('tests/e2e/weather-d5-help.spec.ts') ? 'ceed448d5aaaa\n' : '';
    }, SHA);
    expect(f('weather-d5-help.spec.ts')).toBe('ceed448');
    expect(f('other.spec.ts')).toBeUndefined();
    expect(calls[0]).toEqual(['log', '-1', '--format=%H', `${SHA}..main`, '--', 'tests/e2e/weather-d5-help.spec.ts']);
  });
  it('prints "touched since: <sha>" only for reds whose spec changed', () => {
    const f = makeTouchedSince((args) => (args.includes('tests/e2e/weather-d5-help.spec.ts') ? 'ceed448d5aaaa' : ''), SHA);
    const text = describeStatus(red, now, f).join('\n');
    expect(text).toContain('weather-d5-help.spec.ts: a (touched since: ceed448)');
    expect(text).toContain('other.spec.ts: b');
    expect(text).not.toContain('b (touched');
    expect(describeStatus(red, now).join('\n')).not.toContain('touched since');
  });
  it('only unrecorded reds are annotated, and a throwing git is ignored', () => {
    const known = { ...red, unrecorded: [] };
    expect(describeStatus(known, now, () => 'abc1234').join('\n')).not.toContain('touched since');
    expect(makeTouchedSince(() => { throw new Error('no git'); }, SHA)('x.spec.ts')).toBeUndefined();
  });
  it('prints a ready brief line per unrecorded red only', () => {
    const f = makeTouchedSince((args) => (args.includes('tests/e2e/weather-d5-help.spec.ts') ? 'ceed448d5aaaa' : ''), SHA);
    const text = describeStatus({ ...red, failed: [...red.failed, { file: 'k.spec.ts', title: 'known' }] }, now, f).join('\n');
    expect(text).toContain('brief: spec tests/e2e/weather-d5-help.spec.ts | title "a" | rerun `pnpm e2e -- tests/e2e/weather-d5-help.spec.ts` | commit since nightly: ceed448');
    expect(text).toContain('brief: spec tests/e2e/other.spec.ts | title "b" | rerun `pnpm e2e -- tests/e2e/other.spec.ts`');
    expect(text).not.toContain('k.spec.ts | title');
    expect(briefLine({ file: 'tests/e2e/x.spec.ts', title: 't' })).not.toContain('commit since');
  });
  it('morningReport passes the lookup through', () => {
    const out = morningReport({ status: red, fix: undefined, push: undefined, nowMs: now, touchedSince: () => 'abc1234' });
    expect(out.join('\n')).toContain('(touched since: abc1234)');
  });
});

describe('fix-prep failure reason', () => {
  const why = 'pnpm install: exit 1: ENOSPC';
  it('prepReasonLines labels the reason on its own line', () => {
    expect(prepReasonLines(['other', `could not prepare the fix worktree: ${why}`])).toEqual([`fix worktree prep failed: ${why}`]);
    expect(prepReasonLines(['blocked: disk 3 GB free'])).toEqual([]);
  });
  it('nightly:status text (morningReport) carries the labelled line', () => {
    const status = { ...pendingStatus(SHA, 'raw-1', '2026-11-19T00:00:00Z'), state: 'red' as const, finishedAt: '2026-11-19T07:00:00Z' };
    const fix = { schema: 1, state: 'blocked', sha: SHA, pushed: false, finishedAt: '2026-11-19T08:00:00Z', results: [], blockers: [`could not prepare the fix worktree: ${why}`] } as unknown as FixStatus;
    const out = morningReport({ status, fix, push: undefined, nowMs: Date.parse('2026-11-19T09:00:00Z') });
    expect(out).toContain(`fix worktree prep failed: ${why}`);
  });
});

describe('old status without times (9 counted, 2 listed)', () => {
  const rep = { file: 'responsive.spec.ts', title: 'fits' };
  const w = { file: 'weather-d5-help.spec.ts', title: 'help' };
  const results = { passed: 1, failed: [...Array.from({ length: 8 }, () => rep), w], flaky: [] };
  const old = (): NightlyStatus => ({ ...finishStatus(pendingStatus(SHA, 'raw-1', 's'), 1, { passed: 1, failed: [rep, w], flaky: [] }, [], 'f', 'PC'), counts: { total: 10, passed: 1, failed: 9, flaky: 0, skipped: 0, knownRed: 0 } });
  const text = (s: NightlyStatus): string => describeStatus(s, 0).join('\n');
  it('rebuilds times from the collected results instead of warning', () => {
    const s = reconcileStatus(old(), results);
    expect(s.failed.find((t) => t.file === rep.file)?.times).toBe(8);
    expect(text(s)).not.toContain('WARNING');
    expect(text(s)).toContain('fits (x8)');
  });
  it('lists all 9 failures when the old status stored bare titles but the results carry the describe path (viewport per test)', () => {
    const vps = ['800x600', '1024x768', '1280x720', '1366x768', '1440x900', '1600x900', '1920x1080', '2560x1440'];
    const full = [...vps.map((v) => ({ file: rep.file, title: `viewport ${v} > ${rep.title}` })), { ...w, title: w.title }];
    const s = reconcileStatus(old(), { passed: 1, failed: full, flaky: [] });
    expect(s.failed).toHaveLength(9);
    expect(s.unrecorded).toHaveLength(9);
    const t = text(s);
    expect(t).not.toContain('WARNING');
    for (const v of vps) expect(t).toContain(`viewport ${v} > fits`);
  });
  it('says the counts include collapsed repeats when no results are present', () => {
    expect(text(reconcileStatus(old(), undefined))).toContain('counts include collapsed repeats from an older status');
    expect(text(reconcileStatus(old(), undefined))).not.toContain('incomplete');
  });
  it('still warns when the results do not account for the count', () => {
    expect(text(reconcileStatus(old(), { passed: 0, failed: [rep, w], flaky: [] }))).toContain('WARNING: 9 failures counted but 2 listed');
  });
  it('parseResults counts a failure outside spec.tests as <unlisted>', () => {
    const r = parseResults({ stats: { unexpected: 3 }, suites: [{ file: 'a.spec.ts', specs: [{ title: 't', tests: [{ status: 'unexpected' }] }] }] });
    expect(r.failed).toHaveLength(2);
    expect(r.failed[1]).toMatchObject({ title: '<unlisted>', times: 2 });
  });
});

describe('verdictLine', () => {
  const g = 'abcdef0123456789';
  it('says the green run is newer and nothing blocks', () => {
    const l = verdictLine({ greenSha: g, originIsAncestor: true, greenInOrigin: false, ahead: 12 });
    expect(l).toContain('abcdef0');
    expect(l).toContain('is newer than origin/main');
    expect(l).toContain('12 commits ahead');
    expect(l).toContain('blocker: none');
  });
  it('blocks when the green run is older than origin/main', () => {
    const l = verdictLine({ greenSha: g, originIsAncestor: false, greenInOrigin: true, ahead: 3 });
    expect(l).toContain('older than origin/main; need a green full run on a newer commit');
  });
  it('names divergence and a missing green run', () => {
    expect(verdictLine({ greenSha: g, originIsAncestor: false, greenInOrigin: false, ahead: 1 })).toContain('diverged');
    expect(verdictLine({ ahead: 5 })).toContain('no green full run recorded');
    expect(verdictLine({ greenSha: g })).toContain('unknown number of commits ahead');
  });
});

describe('staleRedNote', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  const at = '2026-11-30T10:00:00Z';
  it('says how old the sha is, how far main moved on, and to rerun the failing files', () => {
    expect(staleRedNote(SHA, at, 3, now)).toBe('  aaaaaaa is 2 h old, main is 3 commits ahead; aaaaaaa is not main HEAD: rerun the failing files before treating this as live');
  });
  it('is silent when S is main HEAD and unsure when the ahead count is unknown', () => {
    expect(staleRedNote(SHA, at, 0, now)).toBeUndefined();
    expect(staleRedNote(SHA, at, undefined, now)).toContain('main is ? commits ahead');
    expect(staleRedNote(SHA, 'junk', 1, now)).toContain('age unknown');
    expect(staleRedNote(SHA, at, 1, now)).toContain('1 commit ahead');
  });
});

describe('precheck rerun on main (stale vs red)', () => {
  const failing = ['tests/repo/a.test.ts > suite > case', 'tests/repo/a.test.ts > other', 'tests/core/b.test.ts', 'src/x.ts TS2322', 'tests/e2e/c.spec.ts > e2e'];
  it('extracts unique vitest files from failing names, ignoring tsc and e2e entries', () => {
    expect(precheckTestFiles(failing)).toEqual(['tests/repo/a.test.ts', 'tests/core/b.test.ts']);
    expect(precheckTestFiles(undefined)).toEqual([]);
  });
  it('a passing rerun marks the precheck STALE and shows both shas; a failing rerun keeps RED', () => {
    const pre = 'a'.repeat(40);
    const head = 'c'.repeat(40);
    const seen: string[][] = [];
    const stale = precheckRerunLine(pre, head, ['tests/repo/a.test.ts'], (f) => { seen.push([...f]); return true; });
    expect(seen).toEqual([['tests/repo/a.test.ts']]);
    expect(stale).toContain('aaaaaaa');
    expect(stale).toContain('ccccccc');
    expect(stale).toContain('STALE');
    const red = precheckRerunLine(pre, head, ['tests/repo/a.test.ts'], () => false);
    expect(red).toContain('RED');
    expect(red).not.toContain('STALE');
  });
  it('does not rerun when shas match or no files are named', () => {
    const run = (): boolean => { throw new Error('must not run'); };
    expect(precheckRerunLine('a'.repeat(40), 'a'.repeat(40), ['t.test.ts'], run)).toBeUndefined();
    expect(precheckRerunLine('a'.repeat(40), 'c'.repeat(40), [], run)).toBeUndefined();
  });
  it('records the PC as the host: pending, and finish with no router line (ranOn never empty)', () => {
    const pend = pendingStatus(SHA, 'raw-1', '2026-11-29T06:00:00Z');
    expect(NIGHTLY_HOST).toBe('pc');
    expect(pend.ranOn).toBe('pc');
    expect(finishStatus(pend, 1, undefined, [], '2026-11-29T08:00:00Z', '').ranOn).toBe('pc');
    expect(finishStatus(pend, 1, undefined, [], '2026-11-29T08:00:00Z', 'PC (job 7, full lane) -> exit 0').ranOn).toContain('PC (job 7');
  });
});
