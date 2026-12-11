import { describe, expect, it } from 'vitest';
import {
  CAUSE_DIED_BEFORE_SUMMARY, NO_TEST_LINES, parseSummary, CAUSE_NO_VITEST_SUMMARY, EMPTY_STATUS, FAILURE_DETAIL_MAX, HISTORY_CAP, LOG_TAIL_LINES, analyzeFailure, failureLines, logCause, parseFailureDetail, appendHistory, decide, expireStale, finish, inNightlyWindow, hourStartMs, nightlyBlocksDay, NIGHTLY_DAY_GRACE_MS, osOffsetMin, unreachableLine, needsReportLine, submitted, tickStale, failureLabel, pendingLine,
  type PcGateStatus,
} from '../../tools/ci/pc-gate-logic';
import { describe as describeStatus, detailLines, readStored } from '../../tools/ci/pc-gate';
import { briefLine } from '../../tools/ci/red-notices';
import { redact } from '../../tools/ci/redact';

const at = (h: number, m = 0) => new Date(2026, 10, 27, h, m);
const base = { mainSha: 'bbb', status: { ...EMPTY_STATUS, sha: 'aaa', state: 'pass' as const }, nightly: 'idle' as const, optIn: true };

describe('inNightlyWindow edges', () => {
  it.each([[22, 29, false], [22, 30, true], [23, 0, true], [0, 0, true], [6, 59, true], [7, 0, false], [12, 0, false]])(
    '%i:%i -> %s', (h, m, want) => { expect(inNightlyWindow(at(h, m))).toBe(want); });
});

describe('OS-time offset (node-tz-offset-vs-os)', () => {
  // OS says 07:30 but Node's getHours() says 06:30 (ICU one hour behind): out of the window only with the injected offset.
  const nodeSays0630 = at(6, 30);
  const off = osOffsetMin(7 * 60 + 30, nodeSays0630);
  it('derives the offset', () => { expect(off).toBe(60); expect(osOffsetMin(23 * 60 + 30, at(0, 30))).toBe(-60); });
  it('07:30 OS time is outside the window although Node says 06:30', () => {
    expect(inNightlyWindow(nodeSays0630)).toBe(true);
    expect(inNightlyWindow(nodeSays0630, off)).toBe(false);
    expect(decide({ ...base, now: nodeSays0630, localOffsetMin: off }).action).toBe('run');
    expect(decide({ ...base, now: nodeSays0630 }).action).toBe('skip');
  });
  it('hour-start and labels use OS time', () => {
    const sub = at(6, 40).getTime();
    expect(decide({ ...base, now: at(6, 50), localOffsetMin: 60, status: { ...base.status, lastSubmitAt: sub } }).reason).toMatch(/clock hour/);
    expect(unreachableLine({ ...EMPTY_STATUS, state: 'unreachable', unreachableSince: at(6, 5).getTime(), unreachableJob: 'j' }, 60)).toContain('since 07:05');
  });
});

describe('decide skip rules', () => {
  it('runs on a new sha', () => { expect(decide({ ...base, now: at(12) }).action).toBe('run'); });
  it('skips without opt-in', () => { expect(decide({ ...base, now: at(12), optIn: false })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('opt-out') as string) }); });
  it('skips 22:30', () => { expect(decide({ ...base, now: at(22, 30) }).action).toBe('skip'); });
  it('runs 22:29', () => { expect(decide({ ...base, now: at(22, 29) }).action).toBe('run'); });
  it('skips 06:59, runs 07:00', () => {
    expect(decide({ ...base, now: at(6, 59) }).action).toBe('skip');
    expect(decide({ ...base, now: at(7, 0) }).action).toBe('run');
  });
  it('skips when nightly pending', () => { expect(decide({ ...base, now: at(12), nightly: 'pending' })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('nightly') as string) }); });
  it('skips an already tested sha', () => { expect(decide({ ...base, now: at(12), mainSha: 'aaa' })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('already tested') as string) }); });
  it('retries the same sha after not-run', () => {
    const status = { ...base.status, sha: 'bbb', state: 'not-run' as const };
    expect(decide({ ...base, now: at(12), status }).action).toBe('run');
  });
  it('annotates risk via classify', () => {
    expect(decide({ ...base, now: at(12), changedPaths: ['src/core/x.ts'] })).toMatchObject({ action: 'run', risk: 'risky' });
    expect(decide({ ...base, now: at(12), changedPaths: ['docs/a.md'] })).toMatchObject({ risk: 'safe' });
  });
});

describe('pending handling', () => {
  const pend = (min: number): PcGateStatus => ({ ...EMPTY_STATUS, sha: 'aaa', state: 'pending', pendingSince: at(12).getTime() - min * 60_000 });
  it('collects, never submits a second job', () => { expect(decide({ ...base, now: at(11, 59), status: pend(10) }).action).toBe('collect'); });
  it('60 min is still fresh, 61 is stale', () => {
    // sha equals main: only the 60 min limit applies (a pending job on an older sha is superseded after 30 min, see pc-gate-supersede.test.ts)
    const onMain = (min: number): PcGateStatus => ({ ...pend(min), sha: base.mainSha });
    expect(decide({ ...base, nightly: 'pending', now: at(12), status: onMain(60) }).action).toBe('collect');
    expect(decide({ ...base, nightly: 'pending', now: at(12), status: onMain(61) }).action).toBe('cancel-stale');
  });
  it('collects inside the nightly window', () => { expect(decide({ ...base, now: at(23), status: { ...EMPTY_STATUS, state: 'pending', pendingSince: at(22, 50).getTime() } }).action).toBe('collect'); });
  it('expireStale records not-run and clears pending', () => {
    const s = expireStale(pend(61), at(12));
    expect(s).toMatchObject({ state: 'not-run', pendingSince: null, notRunStreak: 1 });
  });
  it('submitted marks pending with the time', () => { expect(submitted(EMPTY_STATUS, 'ccc', at(9))).toMatchObject({ state: 'pending', sha: 'ccc', pendingSince: at(9).getTime() }); });
});

describe('finish', () => {
  it('green sets lastGreenSha', () => { expect(finish(EMPTY_STATUS, { now: at(9), sha: 's1', rc: 0 })).toMatchObject({ state: 'pass', lastGreenSha: 's1' }); });
  it('red keeps lastGreenSha and records firstRedSha', () => {
    const g = finish(EMPTY_STATUS, { now: at(9), sha: 's1', rc: 0 });
    const r = finish(g, { now: at(10), sha: 's2', rc: 1, failed: ['a.test.ts'] });
    expect(r).toMatchObject({ state: 'red', lastGreenSha: 's1', firstRedSha: 's2', redSince: at(10).getTime() });
    const r2 = finish(r, { now: at(10, 30), sha: 's3', rc: 1, failed: ['a.test.ts'] });
    expect(r2).toMatchObject({ firstRedSha: 's2', lastGreenSha: 's1' });
  });
  it('red to green updates lastGreenSha and clears red/freeze', () => {
    const r = finish(EMPTY_STATUS, { now: at(9), sha: 's2', rc: 1, failed: ['a', 'b', 'c'] });
    expect(r.freeze.on).toBe(true);
    const g = finish(r, { now: at(9, 40), sha: 's3', rc: 0 });
    expect(g).toMatchObject({ state: 'pass', lastGreenSha: 's3', firstRedSha: null, redSince: null, failed: [], freeze: { on: false } });
  });
  it('any red freezes at once, even a single failing file', () => {
    expect(finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a'] }).freeze).toEqual({ on: true, reason: 'red on main' });
    expect(finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a', 'b', 'c'] }).freeze.on).toBe(true);
  });
  it('not-run (93/94/97/other) is never a verdict and counts a streak', () => {
    let s = finish(EMPTY_STATUS, { now: at(9), sha: 's1', rc: 0 });
    for (const [i, rc] of [94, 93, 97].entries()) {
      s = finish(s, { now: at(10 + i), sha: 's2', rc });
      expect(s).toMatchObject({ state: 'not-run', lastGreenSha: 's1', notRunStreak: i + 1 });
    }
    expect(needsReportLine(s)).toBe(true);
    expect(finish(s, { now: at(14), sha: 's2', rc: 0 }).notRunStreak).toBe(0);
  });
  it('streak below 3 has no report line; red resets the streak', () => {
    const s = finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 94 });
    expect(needsReportLine(s)).toBe(false);
    expect(finish(s, { now: at(10), sha: 's', rc: 1, failed: ['a'] }).notRunStreak).toBe(0);
  });
  it('a red keeps its freeze through not-runs', () => {
    const r = finish(EMPTY_STATUS, { now: at(9), sha: 's', rc: 1, failed: ['a'] });
    expect(finish(r, { now: at(11), sha: 's', rc: 94 })).toMatchObject({ state: 'not-run', freeze: { on: true } });
  });
});

describe('appendHistory', () => {
  it('caps at 200 keeping the newest', () => {
    let h: number[] = [];
    for (let i = 0; i < HISTORY_CAP + 5; i++) h = appendHistory(h, i);
    expect(h).toHaveLength(HISTORY_CAP);
    expect(h[h.length - 1]).toBe(HISTORY_CAP + 4);
    expect(h[0]).toBe(5);
  });
});

describe('tickStale', () => {
  const iso = (d: Date) => d.toISOString();
  it('reports a status pending 37 h as stale', () => {
    const now = at(12);
    const st = { ...EMPTY_STATUS, state: 'pending' as const, pendingSince: now.getTime() - 37 * 3_600_000, updatedAt: iso(now) };
    expect(tickStale(now, st)).toMatch(/^STALE: /);
  });
  it('reports no tick for N min after 2x30 min outside the window', () => {
    expect(tickStale(at(12), { ...EMPTY_STATUS, updatedAt: iso(at(10, 50)) })).toBe('STALE: no tick for 70 min');
    expect(tickStale(at(12), { ...EMPTY_STATUS, updatedAt: iso(at(11, 30)) })).toBeNull();
  });
  it('never alarms inside the nightly window', () => {
    const old = { ...EMPTY_STATUS, state: 'pending' as const, pendingSince: 0, updatedAt: iso(at(1)) };
    expect(tickStale(at(3), old)).toBeNull();
  });
});

describe('failure detail parser', () => {
  const id = (s: string): string => s;
  const lint = ['\u001b[4m/Users/bob/repo/src/a.ts\u001b[0m', '  12:5  error  Unexpected any  @typescript-eslint/no-explicit-any', ''].join('\n');
  const tsc = 'src/b.ts(3,4): error TS2322: Type string is not assignable to number.\nsrc/c.ts:7:1 - error TS1005: ; expected.';
  const vitest = ' RUN  v3.0.0\n ✓ tests/repo/ok.test.ts (3)\n FAIL  tests/repo/x.test.ts > suite > does a thing\nAssertionError: expected 1 to be 2\n Test Files  1 failed (2)';
  const e2e = '  1) [chromium] › e2e/menu.spec.ts:10:5 › menu opens\n\n    Error: expect(locator).toBeVisible()';

  it('lint: file header plus line:col error, redacted by the redactFn', () => {
    expect(parseFailureDetail(lint, redact)).toEqual(['~/repo/src/a.ts:12:5  error  Unexpected any  @typescript-eslint/no-explicit-any']);
  });
  it('tsc error lines', () => {
    expect(parseFailureDetail(tsc, id)).toEqual(['src/b.ts(3,4): error TS2322: Type string is not assignable to number.', 'src/c.ts:7:1 - error TS1005: ; expected.']);
  });
  it('vitest failing test names and assertion', () => {
    expect(parseFailureDetail(vitest, id)).toEqual(['FAIL  tests/repo/x.test.ts > suite > does a thing', 'AssertionError: expected 1 to be 2']);
  });
  it('playwright failure heading and error', () => {
    expect(parseFailureDetail(e2e, id)).toEqual(['1) [chromium] › e2e/menu.spec.ts:10:5 › menu opens', 'Error: expect(locator).toBeVisible()']);
  });
  it('caps at 10 lines and redacts addresses', () => {
    const many = Array.from({ length: 30 }, (_, i) => `src/f${String(i)}.ts(1,1): error TS1: bad 10.0.0.${String(i)}`).join('\n');
    const got = parseFailureDetail(many, redact);
    expect(got).toHaveLength(FAILURE_DETAIL_MAX);
    expect(got.join('\n')).not.toMatch(/10\.0\.0\.\d/);
    expect(got[0]).toContain('<addr>');
  });
  it('empty for a clean log', () => { expect(parseFailureDetail('all good\n', id)).toEqual([]); });
});

describe('red notice detail', () => {
  it('prints the redacted detail lines under the notice line', () => {
    const n = { id: 'rn1', at: 'x', sha: 'abc1234', failed: ['a.ts'], acked: false, redmain: false, detail: ['stage lint exit 1', '  a.ts:1:1 error 10.1.2.3'.replace('10.1.2.3', '<addr>')] };
    expect(briefLine(n)).toBe('rn1 x PC gate red at abc1234: a.ts\n  stage lint exit 1\n    a.ts:1:1 error <addr>');
  });
});

describe('analyzeFailure', () => {
  const id = (s: string): string => s;
  const cut = ` RUN  v3.0.0\n${Array.from({ length: 60 }, (_, i) => ` ✓ tests/repo/t${String(i)}.test.ts (1)`).join('\n')}\n`;
  it('names a log that ends without a vitest summary and keeps the last 40 lines', () => {
    const f = analyzeFailure(cut, 1, 'vitest', 'raw-9', id);
    expect(f.cause).toBe(CAUSE_NO_VITEST_SUMMARY);
    expect(f.tail).toHaveLength(LOG_TAIL_LINES);
    expect(f.tail[f.tail.length - 1]).toContain('t59.test.ts');
    expect(f).toMatchObject({ stage: 'vitest', exitCode: 1, rawId: 'raw-9' });
  });
  it('no cause when the vitest summary is present', () => {
    expect(analyzeFailure(`${cut} Test Files  60 passed (60)\n`, 1, null, null, id).cause).toBeNull();
  });
  it('no cause when vitest never started', () => { expect(logCause('eslint failed\n')).toBeNull(); });
  it('failureLines: stage, exit, cause, detail and the gpu:log command', () => {
    const f = analyzeFailure(`${cut}src/b.ts(3,4): error TS2322: nope\n`, 1, 'typecheck', 'raw-9', id);
    expect(failureLines(f)).toEqual(['stage typecheck exit 1: log ended without a vitest summary', '  src/b.ts(3,4): error TS2322: nope', '  typecheck output:', '  > log has no stage output', '  full log: pnpm gpu:log raw-9']);
    expect(failureLines(null)).toEqual([]);
  });
});

describe('empty-log and died-before-summary reports', () => {
  const id = (s: string): string => s;
  const header = 'PC gate job raw-20261130-022525-unit-f515b2\nqueued behind unknown\n';
  it('header-only log: prints the no-test-lines message, the log tail and the gpu:log command', () => {
    const f = analyzeFailure(header, 1, 'test', 'raw-1', id);
    const lines = failureLines(f);
    expect(lines).toContain(`  ${NO_TEST_LINES}`);
    expect(lines).toContain('  | queued behind unknown');
    expect(lines[lines.length - 1]).toBe('  full log: pnpm gpu:log raw-1');
  });
  it('a completely empty log says so', () => {
    expect(failureLines(analyzeFailure('', 1, 'test', 'raw-2', id))).toContain('  | (log is empty)');
  });
  it('prints at most 20 tail lines', () => {
    const log = Array.from({ length: 50 }, (_, i) => `line ${String(i)}`).join('\n');
    const shown = failureLines(analyzeFailure(log, 1, null, null, id)).filter((l) => l.startsWith('  | '));
    expect(shown).toHaveLength(20);
    expect(shown[19]).toBe('  | line 49');
  });
  it('redacts the tail', () => {
    const f = analyzeFailure('secret-host here\n', 1, null, null, (s) => s.replace('secret-host', '<pc>'));
    expect(failureLines(f).join('\n')).not.toContain('secret-host');
  });
  it('an in-progress summary (complete:false) is "died before summary" with stage, exit hint, RAM and disk', () => {
    const summary = parseSummary(JSON.stringify({ complete: false, running: ['lint', 'test'], freeRamMb: 812, freeDiskGb: 40, steps: [{ name: 'typecheck', ok: true, exit: 0, sec: 9.5 }] }));
    const f = analyzeFailure(header, 124, 'test', 'raw-3', id, summary);
    expect(f.cause).toBe(`${CAUSE_DIED_BEFORE_SUMMARY} (running: lint+test)`);
    const text = failureLines(f).join('\n');
    expect(text).toContain('timeout (hard limit), free RAM 812 MB, free disk 40 GB');
    expect(text).toContain('stages: typecheck ok 9.5 s');
  });
  it('no summary at all and no parsable lines: died before summary', () => {
    expect(analyzeFailure(header, 1, null, null, id).cause).toContain(CAUSE_DIED_BEFORE_SUMMARY);
  });
  it('classifies a stage by its ok token: "depcruise ok -6.4 s" (clock stepped back) is not a failed stage', () => {
    const summary = parseSummary(JSON.stringify({ complete: true, freeRamMb: 1, freeDiskGb: 1, steps: [{ name: 'depcruise', ok: true, exit: 0, sec: -6.4 }, { name: 'test', ok: false, exit: 1, sec: 70, firstError: 'x', failingFiles: [] }] }));
    const lines = failureLines(analyzeFailure(header, 1, 'test', 'raw-neg', id, summary));
    expect(lines).toContain('  stages: depcruise ok -6.4 s; test FAIL exit 1 70 s');
    expect(lines).toContain('  failed stages (1): test');
  });
  it('a complete summary shows per-stage timing and each failing stage first error', () => {
    const summary = parseSummary(JSON.stringify({ complete: true, freeRamMb: 1, freeDiskGb: 1, steps: [{ name: 'lint', ok: true, exit: 0, sec: 3 }, { name: 'test', ok: false, exit: 1, sec: 70, firstError: 'AssertionError: x', failingFiles: ['tests/a.test.ts'] }] }));
    const lines = failureLines(analyzeFailure(header, 1, 'test', 'raw-4', id, summary));
    expect(lines).toContain('  stages: lint ok 3 s; test FAIL exit 1 70 s');
    expect(lines).toContain('  test: AssertionError: x');
    expect(lines.join('\n')).not.toContain(NO_TEST_LINES);
  });
  it('parseSummary: null on junk, old summaries count as complete', () => {
    expect(parseSummary('nope')).toBeNull();
    expect(parseSummary('{"steps":[]}')?.complete).toBe(true);
  });
});

describe('status labels the failure list with its raw id and sha', () => {
  it('shows the failing run and the pending job separately when the shas differ', () => {
    const id = (x: string): string => x;
    const failure = { ...analyzeFailure('src/b.ts(3,4): error TS2322: nope\n', 1, 'typecheck', 'raw-old', id), sha: 'aaaaaaa1111' };
    const st = { ...readStored('/nonexistent-tte-gate-dir'), state: 'pending' as const, sha: 'bbbbbbb2222', rawId: 'raw-new', failure };
    const lines = detailLines(st);
    expect(lines[0]).toBe('pending job raw-new on bbbbbbb');
    expect(lines[1]).toBe('failures from raw-old on aaaaaaa');
    expect(lines.indexOf('failures from raw-old on aaaaaaa')).toBeLessThan(lines.findIndex((l) => l.startsWith('stage ')));
  });
  it('helpers: no label without a failure, no pending line unless pending', () => {
    expect(failureLabel(null)).toBeNull();
    expect(pendingLine({ state: 'red', sha: 'abc' }, 'r')).toBeNull();
    expect(detailLines({ ...readStored('/nonexistent-tte-gate-dir'), state: 'pass' })).toEqual([]);
  });
});

describe('status line marks a stale sha', () => {
  const red = { ...readStored('/nonexistent-tte-gate-dir'), state: 'red' as const, sha: 'aaaaaaa1111', failed: ['tests/repo/x.test.ts'] };
  it('says STALE when the status sha is not main HEAD', () => {
    const l = describeStatus(red, 'bbbbbbb2222');
    expect(l).toContain('STALE (main is bbbbbbb)');
    expect(l).toContain('failed tests/repo/x.test.ts');
  });
  it('is not stale when the sha matches or main is unknown', () => {
    expect(describeStatus(red, 'aaaaaaa1111')).not.toContain('STALE');
    expect(describeStatus(red)).not.toContain('STALE');
  });
});

describe('daytime nightly retry blocks at most one slot (slo-t3b-gate-side)', () => {
  const h = 3_600_000;
  const noon = at(12);
  it('nightly pending 3 h+ by day does not skip; 1 h still skips', () => {
    expect(decide({ ...base, now: noon, nightly: 'pending', nightlyStartedAt: noon.getTime() - 3 * h - 1 }).action).toBe('run');
    expect(decide({ ...base, now: noon, nightly: 'pending', nightlyStartedAt: null }).action).toBe('skip');
  });
  it('a nightly submitted after 07:00 never blocks (pending since 10:44, now 11:05 -> run)', () => {
    expect(decide({ ...base, now: at(11, 5), nightly: 'pending', nightlyStartedAt: at(10, 44).getTime() }).action).toBe('run');
  });
  it('an overnight nightly blocks for at most 60 min after 07:00', () => {
    const started = at(5, 30).getTime();
    expect(decide({ ...base, now: at(7, 30), nightly: 'pending', nightlyStartedAt: started })).toMatchObject({ action: 'skip', reason: 'nightly run pending' });
    expect(decide({ ...base, now: at(8, 1), nightly: 'pending', nightlyStartedAt: started }).action).toBe('run');
  });
  it('by night the window skip is unchanged however old the nightly is', () => {
    expect(decide({ ...base, now: at(23), nightly: 'pending', nightlyStartedAt: at(23).getTime() - 5 * h })).toMatchObject({ action: 'skip', reason: (expect.stringContaining('window') as string) });
  });
});

describe('nightlyBlocksDay boundaries', () => {
  const day = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m);
  it('the grace is one hour', () => { expect(NIGHTLY_DAY_GRACE_MS).toBe(60 * 60_000); });
  // offset 60: Node clock is one hour behind OS time, so every Node time below is OS time minus 1 h.
  it.each([0, 60])('offset %i', (off) => {
    const t = (d: number, h: number, m = 0) => day(d, h - off / 60, m); // OS wall time h:m
    const start0200 = t(27, 2).getTime();
    expect(nightlyBlocksDay(t(27, 7, 59), start0200, off)).toBe(true);
    expect(nightlyBlocksDay(t(27, 8, 0), start0200, off)).toBe(false);
    expect(nightlyBlocksDay(t(27, 8, 1), start0200, off)).toBe(false);
    expect(nightlyBlocksDay(t(27, 3), start0200, off)).toBe(true);
    expect(nightlyBlocksDay(t(27, 7, 59), t(27, 7).getTime(), off)).toBe(false);
    expect(nightlyBlocksDay(t(27, 7, 30), t(27, 7, 0).getTime() - 1, off)).toBe(true);
    expect(nightlyBlocksDay(t(27, 7, 59), null, off)).toBe(true);
    expect(nightlyBlocksDay(t(27, 15), undefined, off)).toBe(true);
    expect(nightlyBlocksDay(t(27, 3), t(26, 23).getTime(), off)).toBe(true);
  });
  it('the offset shifts the 07:00 edge', () => {
    // Same Node clock, different OS offset: at Node 07:30 the offset-0 clock is 30 min past the edge (inside grace), the offset-60 clock is 08:30 (past grace).
    const start = day(27, 5).getTime();
    expect(nightlyBlocksDay(day(27, 7, 30), start, 0)).toBe(true);
    expect(nightlyBlocksDay(day(27, 7, 30), start, 60)).toBe(false); // OS 08:30, past grace
    expect(nightlyBlocksDay(day(27, 6, 30), start, 60)).toBe(true); // OS 07:30, inside grace
  });
});

describe('hourStartMs', () => {
  const HOUR = 3_600_000;
  const local = (h: number, m = 0, s = 0) => new Date(2026, 11, 9, h, m, s);
  it('floors a mid-hour instant to :00 with offset 0 (also the default)', () => {
    expect(hourStartMs(local(12, 34, 56))).toBe(local(12).getTime());
    expect(hourStartMs(local(12, 34, 56), 0)).toBe(local(12).getTime());
  });
  it('an instant exactly on the hour maps to itself, one ms before maps an hour back', () => {
    expect(hourStartMs(local(12))).toBe(local(12).getTime());
    expect(hourStartMs(local(12), 60)).toBe(local(12).getTime());
    expect(hourStartMs(new Date(local(12).getTime() - 1))).toBe(local(12).getTime() - HOUR);
  });
  it.each([[60], [-300]])('whole-hour offset %i floors on the offset clock', (off) => {
    expect(hourStartMs(local(12, 34, 56), off)).toBe(local(12).getTime());
  });
  it('half-hour offset +330 gives a start at :30 of the machine clock', () => {
    // offset clock reads 18:04, so its hour start is 18:00, i.e. 12:30 machine time
    expect(hourStartMs(local(12, 34, 56), 330)).toBe(local(12, 30).getTime());
    expect(hourStartMs(local(12, 30), 330)).toBe(local(12, 30).getTime());
  });
});
