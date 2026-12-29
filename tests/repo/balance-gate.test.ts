// PR-sample balance gate: hard invariants only, fast (a few seconds). The full tournament lives in
// tests/fixtures/balance/baseline.json and is diffed by `pnpm balance:compare` (nightly). See docs/BALANCE.md.
import { existsSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { collectCommands } from '../../src/core/agents/agent';
import { getCharacter } from '../../src/core/data/characters';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { createMatch } from '../../src/core/sim/match';
import { cooldownIdx } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { ARCADE_2V2_BASELINE_PATH, ARCADE_3V3_BASELINE_PATH, ARCADE_3V3_PARAMS, main as balanceMain, ARCADE_2V2_PARAMS, ARCADE_BASELINE_PATH, ARCADE_FULL_BASELINE_PATH, ARCADE_PARAMS, BASELINE_PATH, FULL_PARAMS, compareReports, type BalanceReport } from '../../tools/sim/balance';
import { DEFAULT_MAX_TICKS, RACES, RELEASED_RACES, makeAgent, partnerOffsets, runPairing, runTournament } from '../../tools/sim/run-match';
import { styleGateFindings } from '../../tools/sim/style-summary';

// Delegates to the real tournament except where a test queues a stub with mockImplementationOnce.
vi.mock('../../tools/sim/run-match', async (orig) => {
  const actual = await orig<typeof import('../../tools/sim/run-match')>();
  return { ...actual, runTournament: vi.fn(actual.runTournament) };
});

/** PR sample: every pairing, 2 seeds (one per side assignment), level 1, scripted vs scripted. */
const SAMPLE = { agents: ['scripted', 'scripted'], seeds: 2, seed: 1, level: 1, difficulty: 1, maxTicks: DEFAULT_MAX_TICKS } as const;

/** At most this fraction of sample matches may end as a stalemate (measured 4.5% in the full tournament). */
const MAX_STALEMATE_RATE = 0.1;

/**
 * Known legacy-numbers outliers (docs/BALANCE.md "Remaining skew"): Sindarosa wins every game (Fire Blast 67 dmg/s), Ishimi
 * loses every game (Slime Blast 7 dmg/s). They must sit at exactly 100% / 0%; any other race there is a regression.
 */
const KNOWN_OUTLIERS: Readonly<Record<string, 0 | 1>> = { sindarosa: 1, ishimi: 0 };

/** Ability ids whose cooldown was booked at least once when `race` (team 0) played `foe`. */
function castAbilities(race: string, foe: string, used: Set<string>): void {
  const world = createMatch({
    simVersion: 0, seed: 1, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(race), xp: 0 }], p2: [{ character: characterId(foe), xp: 0 }],
  });
  const agents = [makeAgent('scripted', race), makeAgent('scripted', foe)] as const;
  const abilities = getCharacter(characterId(race)).abilities;
  const s = world.state;
  const last = [0, 0];
  for (let tick = 0; tick < 3000 && (s.hp[0] ?? 0) > 0 && (s.hp[1] ?? 0) > 0; tick++) {
    step(world, collectCommands(world, agents));
    for (const slot of [0, 1] as const) {
      const cd = s.abil[cooldownIdx(0, slot)] ?? 0;
      if (cd !== last[slot]) used.add(String(abilities[slot]));
      last[slot] = cd;
    }
  }
}

describe('balance PR sample', () => {
  const t = runTournament(SAMPLE);

  it('plays every pairing and no match exceeds the tick cap', () => {
    expect(t.matches).toBe((RACES.length * (RACES.length - 1) * SAMPLE.seeds) / 2);
    for (const p of t.pairs) {
      expect(p.endReasons.timeout).toBe(0);
      expect(p.meanTicks).toBeLessThanOrEqual(DEFAULT_MAX_TICKS);
    }
  });

  it('stalemates stay below the documented fraction', () => {
    const stalemates = t.pairs.reduce((n, p) => n + p.endReasons.stalemate, 0);
    expect(stalemates / t.matches).toBeLessThanOrEqual(MAX_STALEMATE_RATE);
  });

  it('is deterministic per seed', () => {
    const a = runPairing({ ...SAMPLE, a: 'fiara', b: 'curomo' });
    const b = runPairing({ ...SAMPLE, a: 'fiara', b: 'curomo' });
    expect(b.results).toEqual(a.results);
    expect(runTournament(SAMPLE)).toEqual(t);
  });

  it('no race wins 0% or 100% except the allowlisted legacy outliers', () => {
    for (const r of t.ranking) {
      const expected = KNOWN_OUTLIERS[r.race];
      if (expected !== undefined) {
        expect(r.winRate).toBe(expected);
      } else {
        expect(r.winRate).toBeGreaterThan(0);
        expect(r.winRate).toBeLessThan(1);
      }
    }
  });

  it('every ability is cast at least once across the sample', () => {
    const used = new Set<string>();
    // Ishimi dies fast against most foes, so each race plays every other race.
    for (const race of RACES) for (const foe of RACES) if (foe !== race) castAbilities(race, foe, used);
    const all = RACES.flatMap((r) => getCharacter(characterId(r)).abilities.slice(0, 2).map(String));
    expect(all.filter((a) => !used.has(a))).toEqual([]);
  });
});

describe('balance baseline', () => {
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as BalanceReport;
  const withRates = (rates: Record<string, number>): BalanceReport => ({ ...baseline, winRates: rates });

  it('covers every race with more seeds per pairing than the PR sample', () => {
    expect(Object.keys(baseline.winRates).sort()).toEqual([...RACES].sort());
    expect(baseline.params.seeds).toBeGreaterThan(SAMPLE.seeds);
  });

  it('compareReports flags a move beyond the tolerance and a missing race', () => {
    expect(compareReports(baseline, baseline).some((r) => r.exceeds)).toBe(false);
    const moved = { ...baseline.winRates, fiara: (baseline.winRates['fiara'] ?? 0) + 0.06 };
    expect(compareReports(baseline, withRates(moved)).find((r) => r.race === 'fiara')?.exceeds).toBe(true);
    const rest = Object.fromEntries(Object.entries(baseline.winRates).filter(([k]) => k !== 'fiara'));
    expect(compareReports(baseline, withRates(rest)).find((r) => r.race === 'fiara')?.exceeds).toBe(true);
  });
});

/**
 * Arcade band checks. 2v2 keeps the 35-65 hard limit (fixture outliers there come from which hero leads a fixed pair).
 * Since SIM_VERSION 122 the 1v1 and full-roster baselines have every hero inside 40-60% with no excused hero (morblass was
 * fixed by the v122 super scale, ARCADE_SUPER_PM 800: .630 -> .576; ideas/done/morblass-super-scaling-plan.md, ideas/done/balance-v120-plan.md).
 * `excused` stays as an optional generic map (hero -> own max), empty by default.
 */
interface Band { readonly min: number; readonly max: number; readonly excused?: Readonly<Record<string, number>> }
const BAND_2V2: Band = { min: 0.35, max: 0.65 };
const BAND_1V1: Band = { min: 0.4, max: 0.6 };
/** Melee-vs-ranged cross (melee score against ranged) must stay at or above this in the 1v1 and full-roster baselines (v122: .48). */
const MIN_CROSS = 0.42;

function bandViolations(report: Pick<BalanceReport, 'winRates'>, band: Band): string[] {
  const out: string[] = [];
  if (Object.keys(report.winRates).length < 24) out.push('fewer than 24 heroes');
  for (const [hero, rate] of Object.entries(report.winRates)) {
    const max = band.excused?.[hero] ?? band.max;
    if (rate < band.min || rate > max) out.push(`${hero} ${String(rate)} outside ${String(band.min)}-${String(max)}`);
  }
  return out;
}
function expectInsideBand(label: string, report: BalanceReport, band: Band): void {
  expect(bandViolations(report, band), label).toEqual([]);
}
function expectCross(label: string, report: BalanceReport): void {
  expect(report.styleSummary?.crossMeleeVsRanged.winRate ?? 0, `${label} melee-vs-ranged cross`).toBeGreaterThanOrEqual(MIN_CROSS);
}

describe('Arcade band helper (fake data: each assertion fails when the data violates it)', () => {
  const ok = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`h${String(i)}`, 0.5]));
  it('accepts a flat field and flags a hero outside 40-60 in 1v1 but not inside 35-65 in 2v2', () => {
    expect(bandViolations({ winRates: ok }, BAND_1V1)).toEqual([]);
    expect(bandViolations({ winRates: { ...ok, h3: 0.61 } }, BAND_1V1)).toHaveLength(1);
    expect(bandViolations({ winRates: { ...ok, h3: 0.39 } }, BAND_1V1)).toHaveLength(1);
    expect(bandViolations({ winRates: { ...ok, h3: 0.61 } }, BAND_2V2)).toEqual([]);
    expect(bandViolations({ winRates: { ...ok, h3: 0.66 } }, BAND_2V2)).toHaveLength(1);
    expect(bandViolations({ winRates: { ...ok, h3: 0.34 } }, BAND_2V2)).toHaveLength(1);
  });
  it('has no excused hero: any hero at 61 fails, morblass included', () => {
    expect(bandViolations({ winRates: { ...ok, morblass: 0.61 } }, BAND_1V1)).toHaveLength(1);
    expect(bandViolations({ winRates: { ...ok, pax: 0.61 } }, BAND_1V1)).toHaveLength(1);
    expect(bandViolations({ winRates: { ...ok, morblass: 0.6 } }, BAND_1V1)).toEqual([]);
    expect(bandViolations({ winRates: { ...ok, morblass: 0.38 } }, BAND_1V1)).toHaveLength(1);
  });
  it('an optional excused map still widens only the named hero', () => {
    const band: Band = { ...BAND_1V1, excused: { h1: 0.65 } };
    expect(bandViolations({ winRates: { ...ok, h1: 0.64 } }, band)).toEqual([]);
    expect(bandViolations({ winRates: { ...ok, h2: 0.64 } }, band)).toHaveLength(1);
  });
  it('flags a short roster', () => {
    expect(bandViolations({ winRates: { a: 0.5 } }, BAND_1V1)).toContain('fewer than 24 heroes');
  });
  it('the cross check fails below .42 and passes at .42', () => {
    const withCross = (winRate: number): BalanceReport => ({ winRates: ok, styleSummary: { crossMeleeVsRanged: { winRate } } }) as unknown as BalanceReport;
    expect(() => { expectCross('fake', withCross(0.41)); }).toThrow();
    expect(() => { expectCross('fake', withCross(0.42)); }).not.toThrow();
    expect(() => { expectCross('fake', { winRates: ok } as BalanceReport); }).toThrow();
  });
});

describe('Arcade balance baseline (WP-arcade-numbers; compared nightly, report only)', () => {
  const arcade = JSON.parse(readFileSync(ARCADE_BASELINE_PATH, 'utf8')) as BalanceReport;

  it('is the Arcade round robin over every race, with its own parameters', () => {
    expect(arcade.params).toEqual(ARCADE_PARAMS);
    expect(Object.keys(arcade.winRates).sort()).toEqual([...RELEASED_RACES].sort());
    expect(arcade.matches).toBe((RELEASED_RACES.length * (RELEASED_RACES.length - 1) * ARCADE_PARAMS.seeds) / 2);
  });

  it('recorded baselines stay inside the band', () => {
    expectInsideBand('arcade-baseline', arcade, BAND_1V1);
    expectCross('arcade-baseline', arcade);
  });

  it('the full-roster baseline (arcade-full-baseline.json, never checked before) stays inside the band too', () => {
    const full = JSON.parse(readFileSync(ARCADE_FULL_BASELINE_PATH, 'utf8')) as BalanceReport;
    expect(full.params).toEqual({ ...ARCADE_PARAMS, roster: 'full' });
    expectInsideBand('arcade-full-baseline', full, BAND_1V1);
    expectCross('arcade-full-baseline', full);
  });

  it('leaves the Classic parameters alone (Classic stays bit-identical)', () => {
    expect(FULL_PARAMS).not.toHaveProperty('ruleset');
    const classic = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as BalanceReport;
    expect(classic.params).toEqual(FULL_PARAMS);
  });
});

describe('Arcade 2v2 balance baseline (WP-arcade-2v2-tune; compared nightly, report only)', () => {
  const tag = JSON.parse(readFileSync(ARCADE_2V2_BASELINE_PATH, 'utf8')) as BalanceReport;

  it('is the Arcade tag-team round robin over every race, with its own parameters', () => {
    expect(tag.params).toEqual(ARCADE_2V2_PARAMS);
    expect(Object.keys(tag.winRates).sort()).toEqual([...RELEASED_RACES].sort());
    expect(tag.matches).toBe((RELEASED_RACES.length * (RELEASED_RACES.length - 1) * ARCADE_2V2_PARAMS.seeds) / 2);
  });

  // SIM 126 (hero push-apart) put abyssor 2v2 outside the band (65.2); SIM 128 (Umbrel trap cap) moved it to 64.1, inside 35-65 by seed noise, so the it.fails became a plain it. ideas/done/arcade-2v2-life-refit-after-stun-v124.md still owes a real refit.
  it('recorded baselines stay inside the band (2v2)', () => {
    expectInsideBand('arcade-2v2-baseline', tag, BAND_2V2);
  });
});

describe('Arcade 3v3 balance baseline (balance-3v3-baseline-guard-1229)', () => {
  const trio = JSON.parse(readFileSync(ARCADE_3V3_BASELINE_PATH, 'utf8')) as BalanceReport;

  it('is the Arcade 3v3 round robin over every race, with its own parameters', () => {
    expect(trio.params).toEqual(ARCADE_3V3_PARAMS);
    expect(Object.keys(trio.winRates).sort()).toEqual([...RELEASED_RACES].sort());
    expect(trio.matches).toBe((RELEASED_RACES.length * (RELEASED_RACES.length - 1) * ARCADE_3V3_PARAMS.seeds) / 2);
  });

  it('recorded baseline stays inside the 1v1 band (3v3)', () => {
    expectInsideBand('arcade-3v3-baseline', trio, BAND_1V1);
  });
});

describe('partnerOffsets (odd roster sizes)', () => {
  it('matches the exact split at 12 and 24', () => {
    expect(partnerOffsets(12, 2)).toEqual([6]);
    expect(partnerOffsets(12, 3)).toEqual([4, 8]);
    expect(partnerOffsets(24, 2)).toEqual([12]);
    expect(partnerOffsets(24, 3)).toEqual([8, 16]);
    expect(partnerOffsets(12, 1)).toEqual([]);
  });

  it('never lets a hero partner itself or another partner in a 13-hero list', () => {
    for (const size of [2, 3]) {
      const offs = partnerOffsets(13, size);
      expect(offs).toHaveLength(size - 1);
      expect(offs.every((k) => Number.isInteger(k) && k > 0 && k < 13)).toBe(true);
      for (let i = 0; i < 13; i++) expect(new Set([i, ...offs.map((k) => (i + k) % 13)]).size).toBe(size);
    }
  });
});

describe('style report (roster WP 0.2; report only, never fails on a number)', () => {
  it('reports the melee/ranged matrix of a small 1v1 round robin', () => {
    const s = runTournament({ ...SAMPLE, seeds: 1 }, RACES, true).styleMatrix;
    expect(s?.heroCount).toEqual({ melee: 5, ranged: 7 });
    // Report only: the findings are printed; the hard gates arrive after roster batch B3.
    console.log('style findings (report only):', s ? styleGateFindings(s) : []);
  });
});

describe('balance:compare params check', () => {
  const stubSummary = () =>
    ({ matches: 1, ranking: [{ race: 'a', winRate: 0.5 }], pairs: [{ endReasons: { stalemate: 0, timeout: 0 } }] }) as unknown as ReturnType<typeof runTournament>;
  const run = (baseParams: object, name: string, extra: string[] = []) => {
    const dir = '.scratch/balance-compare-params-mismatch';
    mkdirSync(dir, { recursive: true });
    const base = { params: baseParams, matches: 1, stalemates: 0, timeouts: 0, winRates: { a: 0.5 } };
    rmSync(`${dir}/${name}-out.json`, { force: true });
    writeFileSync(`${dir}/${name}-base.json`, JSON.stringify(base));
    if (!name.startsWith('refuse')) vi.mocked(runTournament).mockImplementationOnce(stubSummary);
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const code = balanceMain(['--baseline', `${dir}/${name}-base.json`, '--out', `${dir}/${name}-out.json`, ...extra]);
    const warnings = err.mock.calls.map((c) => String(c[0]));
    err.mockRestore();
    log.mockRestore();
    const out = (existsSync(`${dir}/${name}-out.json`) ? JSON.parse(readFileSync(`${dir}/${name}-out.json`, 'utf8')) : {}) as { paramsMatch: boolean };
    return { code, warnings, out };
  };

  it('warns and records paramsMatch false when the baseline was recorded with other params, exit unchanged', () => {
    const r = run({ ...FULL_PARAMS, seeds: 3 }, 'mismatch', ['--allow-seed-mismatch']);
    expect(r.out.paramsMatch).toBe(false);
    expect(r.warnings.some((w) => w.includes('params') && w.includes('seeds'))).toBe(true);
    expect(r.code).toBe(0);
  });

  it('refuses unequal seed counts with a one-line message and exit 2, before any tournament runs', () => {
    vi.mocked(runTournament).mockClear();
    const r = run({ ...FULL_PARAMS, seeds: 3 }, 'refuse');
    expect(r.code).toBe(2);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toContain('refuses unequal seeds');
    expect(r.warnings[0]).not.toContain('\n');
    expect(runTournament).not.toHaveBeenCalled();
  });

  it('matching params keep paramsMatch true and print no warning', () => {
    const r = run(FULL_PARAMS, 'match');
    expect(r.out.paramsMatch).toBe(true);
    expect(r.warnings).toEqual([]);
    expect(r.code).toBe(0);
  });
});
