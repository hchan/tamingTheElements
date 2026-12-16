// Cases added after a mutation probe (mutation-probe-tools-ci-8-1216) showed the sibling tests of these tools/ci helpers stayed green under a flipped condition or constant.
import { describe, expect, it } from 'vitest';
import { parseBase } from '../../tools/ci/changed-files';
import { retryOn89, retryOpts } from '../../tools/ci/e2e-retry';
import { isRecordedE2eRed, markKnownRed } from '../../tools/ci/evidence-known-red';
import { localDate } from '../../tools/ci/local-date';
import { estimateSec, specsOfTiers, testCount } from '../../tools/ci/e2e-p0';
import { isIncompleteResult, parseFailingFiles, rerunCandidates } from '../../tools/ci/gate-rerun';
import { loadVerdict } from '../../tools/ci/load-check';
import { releaseCpuSlotFromEnv } from '../../tools/ci/cpu-slot-release';
import type { EvidenceRow } from '../../tools/ci/evidence';
import type { Durations } from '../../tools/ci/touched-specs';
import type { TierData } from '../../tools/ci/test-tiers';

describe('parseBase', () => {
  it('takes the value, falls back on empty or absent, honours a custom default', () => {
    expect(parseBase(['--base', 'dev'])).toBe('dev');
    expect(parseBase(['--base='], 'x')).toBe('x');
    expect(parseBase([], 'x')).toBe('x');
    expect(parseBase([])).toBe('main');
  });
});

describe('retryOpts / retryOn89', () => {
  const noop = (): Promise<void> => Promise.resolve();
  it('parses env numbers strictly with defaults 3 and 120', () => {
    expect(retryOpts({}, noop, () => {})).toMatchObject({ retries: 3, waitSec: 120 });
    expect(retryOpts({ TTE_E2E_RETRY_89: '0', TTE_E2E_RETRY_89_WAIT_SEC: '5' }, noop, () => {})).toMatchObject({ retries: 0, waitSec: 5 });
    expect(retryOpts({ TTE_E2E_RETRY_89: '999' }, noop, () => {}).retries).toBe(999);
    expect(retryOpts({ TTE_E2E_RETRY_89: '1000' }, noop, () => {}).retries).toBe(3);
  });
  it('makes exactly 1 + retries attempts on 89, logging each retry and sleeping the wait', async () => {
    let n = 0;
    const logs: string[] = [];
    const sleeps: number[] = [];
    const code = await retryOn89(() => Promise.resolve((n++, 89)), { retries: 2, waitSec: 7, sleep: (s) => Promise.resolve(void sleeps.push(s)), log: (l) => logs.push(l) });
    expect(code).toBe(89);
    expect(n).toBe(3);
    expect(sleeps).toEqual([7, 7]);
    expect(logs[0]).toContain('retry 1/2 in 7s');
  });
  it('does not retry any other code', async () => {
    let n = 0;
    expect(await retryOn89(() => Promise.resolve((n++, 88)), { retries: 3, waitSec: 1, sleep: noop, log: () => {} })).toBe(88);
    expect(n).toBe(1);
  });
});

describe('localDate', () => {
  it('uses the local month (1-based) and day, zero padded', () => {
    expect(localDate(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
    expect(localDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('isRecordedE2eRed / markKnownRed', () => {
  const entry = { file: 'tests/e2e/a.spec.ts', titleIncludes: 'boom' };
  it('matches by basename and substring, never a unit entry or another spec', () => {
    expect(isRecordedE2eRed([entry], { file: 'x/y/a.spec.ts', title: 'a boom b' })).toBe(true);
    expect(isRecordedE2eRed([entry], { file: 'a.spec.ts', title: 'fine' })).toBe(false);
    expect(isRecordedE2eRed([entry], { file: 'b.spec.ts', title: 'boom' })).toBe(false);
    expect(isRecordedE2eRed([{ ...entry, kind: 'unit' }], { file: 'a.spec.ts', title: 'boom' })).toBe(false);
    expect(isRecordedE2eRed([{ ...entry, kind: 'e2e' }], { file: 'a.spec.ts', title: 'boom' })).toBe(true);
  });
  const row = (o: Partial<EvidenceRow>): EvidenceRow => ({ sha: 's', tree: 't', check: 'e2e-full', verdict: 'red', coverage: 'full', ranOn: 'pc', at: 'z', logRef: '', ...o });
  it('marks only red e2e-full rows with non-empty, all-recorded failures; drops a stale flag', () => {
    const ok = { s: [{ file: 'a.spec.ts', title: 'boom' }] };
    expect(markKnownRed([row({})], [entry], ok)[0]?.knownRed).toBe(true);
    expect(markKnownRed([row({})], [entry], { s: [] })[0]?.knownRed).toBeUndefined();
    expect(markKnownRed([row({})], [entry], {})[0]?.knownRed).toBeUndefined();
    expect(markKnownRed([row({})], [entry], { s: [...ok.s, { file: 'a.spec.ts', title: 'other' }] })[0]?.knownRed).toBeUndefined();
    expect(markKnownRed([row({ verdict: 'ok' })], [entry], ok)[0]?.knownRed).toBeUndefined();
    expect(markKnownRed([row({ check: 'gate-fast' as EvidenceRow['check'] })], [entry], ok)[0]?.knownRed).toBeUndefined();
    const stale = markKnownRed([row({ knownRed: true })], [entry], { s: [] })[0] as EvidenceRow;
    expect('knownRed' in stale).toBe(false);
  });
});

describe('e2e-p0 selection and estimates', () => {
  const tiers: TierData = { files: { 'a.spec.ts': 'P0', 'b.spec.ts': 'P1' }, defaultTier: 'P2' } as unknown as TierData;
  const d = { smoke: { sec: 10, tests: 2 }, specs: { 'a.spec.ts': { sec: 5, tests: 3 }, 'z.spec.ts': { sec: 7, tests: 4 } } } as unknown as Durations;
  it('filters by tier, defaults unknown files, sorts', () => {
    expect(specsOfTiers(['z/b.spec.ts', 'x/a.spec.ts', 'c.spec.ts'], tiers)).toEqual(['x/a.spec.ts']);
    expect(specsOfTiers(['c.spec.ts', 'b.spec.ts'], tiers, ['P1', 'P2'])).toEqual(['b.spec.ts', 'c.spec.ts']);
  });
  it('adds smoke plus recorded files; unrecorded files add zero', () => {
    expect(estimateSec(['a.spec.ts', 'z.spec.ts', 'q.spec.ts'], d)).toBe(22);
    expect(testCount(['a.spec.ts', 'z.spec.ts', 'q.spec.ts'], d)).toBe(9);
    expect(estimateSec([], d)).toBe(10);
  });
});

describe('gate-rerun parsing', () => {
  it('parses distinct failing files incl. project-prefixed lines, ignoring other extensions', () => {
    const out = ' FAIL  a.test.ts > s > t\n FAIL  a.test.ts > s > u\n FAIL  |repo| b.test.mts > x\n FAIL  c.ts > x\n';
    expect(parseFailingFiles(out)).toEqual(['a.test.ts', 'b.test.mts']);
  });
  it('flags a crash marker or a failed count above the FAIL lines', () => {
    expect(isIncompleteResult(' FAIL  a.test.ts > t\n Tests  1 failed | 2 passed\n')).toBe(false);
    expect(isIncompleteResult(' FAIL  a.test.ts > t\n Tests  2 failed | 2 passed\n')).toBe(true);
    expect(isIncompleteResult('Unhandled Rejection')).toBe(true);
    expect(isIncompleteResult('Tests  3 failed')).toBe(true);
    expect(isIncompleteResult('all fine')).toBe(false);
  });
  it('reruns only the test step, 1..2 files, nonzero non-143 code, not disabled', () => {
    const one = ' FAIL  a.test.ts > t\n';
    const two = one + ' FAIL  b.test.ts > t\n';
    expect(rerunCandidates('test', 1, one, {})).toEqual(['a.test.ts']);
    expect(rerunCandidates('test', 1, two, {})).toEqual(['a.test.ts', 'b.test.ts']);
    expect(rerunCandidates('test', 1, two + ' FAIL  c.test.ts > t\n', {})).toEqual([]);
    expect(rerunCandidates('test', 1, 'nothing', {})).toEqual([]);
    expect(rerunCandidates('lint', 1, one, {})).toEqual([]);
    expect(rerunCandidates('test', 0, one, {})).toEqual([]);
    expect(rerunCandidates('test', 143, one, {})).toEqual([]);
    expect(rerunCandidates('test', 1, one, { TTE_GATE_NO_RERUN: '1' })).toEqual([]);
    expect(rerunCandidates('test', 1, one, { TTE_GATE_NO_RERUN: '0' })).toEqual(['a.test.ts']);
  });
});

describe('loadVerdict', () => {
  it('compares inclusively against the cap, the cores, or 14', () => {
    expect(loadVerdict(4, ['--cap', '4'], 8)).toMatchObject({ cap: 4, ok: true });
    expect(loadVerdict(4.1, ['--cap=4'], 8).ok).toBe(false);
    expect(loadVerdict(8, [], 8).ok).toBe(true);
    expect(loadVerdict(8.5, [], 8).ok).toBe(false);
    expect(loadVerdict(14, [], 0)).toMatchObject({ cap: 14, ok: true });
    expect(loadVerdict(1, ['--cap', '0'], 8).error).toBeDefined();
    expect(loadVerdict(1, ['--cap', '1e1'], 8).error).toBeDefined();
    expect(loadVerdict(1, ['--cap'], 8).error).toContain('needs a value');
    expect(loadVerdict(1, ['--cap', '2.5'], 8).cap).toBe(2.5);
  });
});

describe('releaseCpuSlotFromEnv', () => {
  const env = { TTE_CPU_SLOT_NAME: 'cpu-slot-1', TTE_CPU_SLOT_ROOT: '/r', TTE_CPU_SLOT_PID: '42' };
  it('releases with the parsed pid and swallows release errors', () => {
    const calls: unknown[][] = [];
    expect(releaseCpuSlotFromEnv(env, (...a) => void calls.push(a) as never)).toBe(true);
    expect(calls).toEqual([[{ root: '/r' }, 'cpu-slot-1', 42]]);
    expect(releaseCpuSlotFromEnv(env, () => { throw new Error('x'); })).toBe(true);
  });
  it('refuses missing, non-numeric, zero or unsafe pids without releasing', () => {
    const calls: unknown[] = [];
    const rel = (): never => void calls.push(1) as never;
    for (const bad of [{ ...env, TTE_CPU_SLOT_PID: '0' }, { ...env, TTE_CPU_SLOT_PID: '-3' }, { ...env, TTE_CPU_SLOT_PID: '99999999999999999999' }, { ...env, TTE_CPU_SLOT_PID: '' }, { ...env, TTE_CPU_SLOT_NAME: '' }, { ...env, TTE_CPU_SLOT_ROOT: '' }, {}]) {
      expect(releaseCpuSlotFromEnv(bad, rel)).toBe(false);
    }
    expect(calls).toEqual([]);
  });
});
