// @vitest-environment node
/** balance.ts --heroes: only the listed heroes' fights, each one the same fight as in the full run. */
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runBalancePc, type BalancePcDeps } from '../../tools/ci/balance-pc';
import { main as routeMain } from '../../tools/ci/balance-route';
import { main, parseBalanceArgs, selectRun } from '../../tools/sim/balance';
import { RELEASED_RACES, lineUpOf, runTournament, scheduledPairings } from '../../tools/sim/run-match';
import { scratchDir } from './helpers/scratch-root';

afterEach(() => { vi.restoreAllMocks(); });

const select = (...args: string[]) => selectRun(parseBalanceArgs(args));
const ARCADE = ['--ruleset', 'arcade'];

describe('--heroes schedule', () => {
  // Six heroes and a short cap: every match times out, so ticks and per-ability damage carry the comparison.
  const races = RELEASED_RACES.slice(0, 6);
  const tiny = { agents: ['scripted', 'scripted'], seeds: 2, seed: 1, level: 1, difficulty: 1, maxTicks: 600, ruleset: 'arcade', aiLevel: 3 } as const;
  const hero = races[4] ?? '';

  it.each([[1, 5], [2, 9], [3, 12]] as const)('team size %i plays %i of the 15 pairings, each identical to the full run', (teamSize, count) => {
    const options = { ...tiny, teamSize };
    const full = runTournament(options, races);
    const part = runTournament(options, races, false, [hero]);
    const fields = (race: string): boolean => lineUpOf(races, race, teamSize).includes(hero);
    const expected = full.pairs.filter((p) => fields(p.a) || fields(p.b));
    expect(part.pairs).toHaveLength(count);
    expect(part.pairs).toStrictEqual(expected);
    expect(part.pairs.every((p) => Object.keys(p.damageByAbility).length > 0)).toBe(true);
    const row = (t: typeof full) => t.ranking.find((r) => r.race === hero);
    expect(row(part)).toStrictEqual(row(full));
  });

  it('counts a partner as taking part, and plays both sides of the released round robin', () => {
    // A team run keeps more than the hero's own team: it is also a partner in other teams.
    for (const [teamSize, count] of [[1, 23], [2, 45], [3, 66]] as const) {
      expect(scheduledPairings(RELEASED_RACES, teamSize, ['quarrak']), String(teamSize)).toHaveLength(count);
      expect(scheduledPairings(RELEASED_RACES, teamSize), String(teamSize)).toHaveLength(276);
    }
    expect(scheduledPairings(RELEASED_RACES, 1, ['quarrak', 'pax'])).toHaveLength(45);
    expect(lineUpOf(RELEASED_RACES, 'quarrak', 3)).toHaveLength(3);
  });
});

describe('--heroes arguments', () => {
  it('takes a comma list or repeats, and leaves the run as it is', () => {
    const plain = select(...ARCADE);
    expect(plain).not.toHaveProperty('heroes');
    const one = select(...ARCADE, '--heroes', 'quarrak,pax', '--heroes', 'quarrak');
    expect(one.heroes).toEqual(['quarrak', 'pax']);
    expect({ params: one.params, races: one.races, baselinePath: one.baselinePath }).toEqual(plain);
  });

  it('refuses an unknown or empty hero, and the options it cannot honour', () => {
    expect(() => select(...ARCADE, '--heroes', 'quarak')).toThrow('unknown hero "quarak"');
    expect(() => select(...ARCADE, '--heroes', 'pax,')).toThrow('unknown hero ""');
    expect(() => select('--heroes', 'quarrak')).toThrow('unknown hero "quarrak"'); // Classic has the legacy 12 only
    for (const extra of [['--record'], ['--seed-range', '0:1'], ['--counts-out', 'x.json']]) {
      expect(() => select(...ARCADE, '--heroes', 'pax', ...extra), extra[0]).toThrow(`--heroes is report-only: it refuses ${extra[0] ?? ''}`);
    }
  });

  it('is refused, not dropped, by the balance:compare and balance:pc wrappers', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const args = [...ARCADE, '--heroes', 'pax'];
    expect(routeMain(['--local', ...args])).toBe(2);
    expect(await runBalancePc(args, { out: () => undefined } as unknown as BalancePcDeps)).toBe(2);
    expect(errors.mock.calls.map((c) => String(c[0]).split('\n')[0])).toEqual(['unknown flag --heroes', 'unknown flag --heroes']);
  });
});

describe('--heroes report', () => {
  it('gives the listed hero its full-run rate and no other hero any', () => {
    const lines: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((s: unknown) => { lines.push(String(s)); });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const dir = scratchDir('balance-heroes');
    try {
      const read = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as {
        current: { winRates: Record<string, number>; matches: number; fullMatches?: number; heroes?: string[]; styleSummary?: object };
        deltas: { race: string; delta: number }[];
      };
      const base = ['--seeds', '1', '--allow-seed-mismatch', '--tolerance', '1'];
      const full = join(dir, 'full.json');
      const part = join(dir, 'part.json');
      expect(main([...base, '--out', full])).toBe(0);
      const whole = read(full).current;
      lines.length = 0;
      expect(main([...base, '--heroes', 'fiara', '--out', part])).toBe(0);
      const got = read(part);
      expect(got.current.winRates).toEqual({ fiara: whole.winRates['fiara'] });
      expect(got.current).toMatchObject({ heroes: ['fiara'], matches: 11, fullMatches: 66 });
      expect(got.current.styleSummary).toBeUndefined();
      expect(got.deltas.map((d) => d.race)).toEqual(['fiara']);
      expect(lines.join('\n')).toContain('played 11 of 66 matches');
      expect(lines.join('\n')).not.toContain('pax');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
