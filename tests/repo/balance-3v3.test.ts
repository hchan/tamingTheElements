// @vitest-environment node
/** balance:compare and balance:pc 3v3: the flags, the same line-ups and seeds as sim:match, and split equals unsplit. */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mergeChunks } from '../../tools/ci/balance-pc-chunks';
import { balanceRoute } from '../../tools/ci/balance-route';
import {
  ARCADE_2V2_BASELINE_PATH, ARCADE_2V2_PARAMS, ARCADE_3V3_BASELINE_PATH, ARCADE_3V3_PARAMS, formatWinRates, main, parseBalanceArgs,
  readBaselineFor, selectRun, toReport, type BalanceReport, type ChunkCounts, type ReportParams,
} from '../../tools/sim/balance';
import {
  ARCADE_MAX_TICKS, DEFAULT_STALEMATE_TICKS, RELEASED_RACES, main as simMatch, runTournament,
} from '../../tools/sim/run-match';

// Delegates to the real tournament except where a test queues a stub with mockImplementationOnce.
vi.mock('../../tools/sim/run-match-tournament', async (orig) => {
  const actual = await orig<typeof import('../../tools/sim/run-match-tournament')>();
  return { ...actual, runTournament: vi.fn(actual.runTournament) };
});

afterEach(() => { vi.restoreAllMocks(); });

const TRIO = ['--ruleset', 'arcade', '--team-size', '3'];
const select = (...extra: string[]) => selectRun(parseBalanceArgs([...TRIO, ...extra]));

describe('3v3 flags', () => {
  it('selects the released heroes, the 3v3 cap and its own baseline path, with --seeds-3v3 or --seeds', () => {
    const run = select();
    expect(run.params).toEqual(ARCADE_3V3_PARAMS);
    expect(run.params.maxTicks).toBe(ARCADE_MAX_TICKS * 3);
    expect(run.races).toEqual(RELEASED_RACES);
    expect(run.baselinePath).toBe(ARCADE_3V3_BASELINE_PATH);
    expect(select('--roster', 'released')).toEqual(run);
    expect(select('--seeds-3v3', '64', '--seed', '41').params).toMatchObject({ seeds: 64, seed: 41 });
    expect(select('--seeds', '64').params.seeds).toBe(64);
  });

  it('refuses bad or misplaced values; 1v1 and 2v2 still refuse --roster released', () => {
    expect(() => select('--seeds-3v3', '0')).toThrow('--seeds-3v3 must be a positive integer');
    expect(() => select('--seeds-3v3', '2', '--seeds', '2')).toThrow('exclusive');
    expect(() => select('--seeds-2v2', '2')).toThrow('--seeds-2v2 needs');
    expect(() => select('--roster', 'full')).toThrow('team size 1');
    for (const args of [['--team-size', '3'], ['--ruleset', 'arcade', '--seeds-3v3', '2'], ['--ruleset', 'arcade', '--team-size', '2', '--seeds-3v3', '2']]) {
      expect(() => selectRun(parseBalanceArgs(args)), args.join(' ')).toThrow('--team-size 3');
    }
    for (const size of ['1', '2']) {
      expect(() => selectRun(parseBalanceArgs(['--ruleset', 'arcade', '--team-size', size, '--roster', 'released']))).toThrow('--roster must be default|full');
    }
  });

  it('is routed to the PC by balance:compare', () => {
    expect(balanceRoute(TRIO)).toBe('pc');
    expect(balanceRoute(['--ruleset', 'arcade', '--seeds-3v3', '4'])).toBe('pc');
  });
});

describe('3v3 matches', () => {
  it('plays the line-ups and match seeds of sim:match --team-size 3 --roster released', () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.mocked(runTournament).mockImplementationOnce(() => ({}) as ReturnType<typeof runTournament>);
    expect(simMatch(['--tournament', ...TRIO, '--roster', 'released', '--seeds', '64', '--json'])).toBe(0);
    const [options, races] = vi.mocked(runTournament).mock.lastCall ?? [];
    const run = select('--roster', 'released', '--seeds-3v3', '64');
    expect(races).toEqual(run.races);
    expect({ maxTicks: ARCADE_MAX_TICKS * 3, ...options }).toEqual({ stalemateTicks: DEFAULT_STALEMATE_TICKS, ...run.params });
  });

  it('gives the same table from seed chunks as from one unsplit run (real sim)', () => {
    const races = RELEASED_RACES.slice(0, 5);
    // A short match cap and few heroes keep this quick; the report types keep the defaults as literals.
    const params = { ...ARCADE_3V3_PARAMS, seeds: 3, maxTicks: 900 } as unknown as ReportParams;
    const whole = toReport(runTournament(params, races, true), params);
    const chunks = [{ from: 2, count: 1 }, { from: 0, count: 2 }].map(({ from, count }): ChunkCounts => ({
      params, from, count, elapsedSec: 1, pairs: runTournament({ ...params, seeds: count, seedFrom: from }, races).pairs,
    }));
    const merged = mergeChunks(chunks, params, races);
    expect(merged).toEqual(whole);
    expect(formatWinRates(merged.winRates)).toBe(formatWinRates(whole.winRates));
    expect(whole.matches).toBe(30);
  });

  it('compares a run with the recorded baseline: exit 0 when nothing moved, exit 1 when a hero moved 6 points', () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((s: unknown) => { lines.push(String(s)); });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const recorded = JSON.parse(readFileSync(ARCADE_3V3_BASELINE_PATH, 'utf8')) as BalanceReport;
    const stub = (rates: BalanceReport['winRates']): void => {
      const ranking = Object.entries(rates).map(([race, winRate]) => ({ race, winRate }));
      vi.mocked(runTournament).mockImplementationOnce(() => ({ pairs: [], ranking, matches: recorded.matches }) as unknown as ReturnType<typeof runTournament>);
    };
    stub(recorded.winRates);
    expect(main(TRIO)).toBe(0);
    expect(lines.join('\n')).toMatch(/fiara .*\+0\.0pp/);
    stub({ ...recorded.winRates, fiara: (recorded.winRates['fiara'] ?? 0) + 0.06 });
    expect(main(TRIO)).toBe(1);
    expect(lines.join('\n')).toMatch(/fiara .*\+6\.0pp +FAIL/);
  });

  it('reads its baseline as 2v2 does, but still reports only when the default 3v3 file is missing', () => {
    const missing = (): string => { throw Object.assign(new Error('no such file'), { code: 'ENOENT' }); };
    expect(readBaselineFor({}, ARCADE_3V3_PARAMS, ARCADE_3V3_BASELINE_PATH, missing)).toBeUndefined();
    expect(() => readBaselineFor({ baseline: 'x.json' }, ARCADE_3V3_PARAMS, 'x.json', missing)).toThrow('no such file');
    expect(() => readBaselineFor({}, ARCADE_2V2_PARAMS, ARCADE_2V2_BASELINE_PATH, missing)).toThrow('no such file');
  });
});
