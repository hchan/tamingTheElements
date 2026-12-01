// Round pacing (read-only measurement, no sim change): runs a few seeded scripted-AI Arcade matches and reports, per match
// and overall, the ticks from a KO to the next round's first fight tick and the length of each round's fight phase, as JSON.
// Usage: tsx tools/sim/round-pacing.ts [--seeds 6] [--seed 1] [--a lavax --b <race>] [--ai-level 3]   (see docs/ROUND-PACING.md)
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { ArcadeW, ARCADE_WORLD_BASE } from '../../src/core/sim/state';
import { RoundPhase } from '../../src/core/data/arcade';
import { RACES, matchSeed, runMatch } from './run-match';

export interface RoundPacing {
  /** Per round: ticks from the first fight tick to the first KO-phase tick (a timeout round ends the same way). */
  readonly roundLengths: readonly number[];
  /** Per KO that is followed by another round: ticks from the first KO-phase tick to the next round's first fight tick. */
  readonly koGaps: readonly number[];
}

/** Reduce a per-tick phase trace (index = tick) to round lengths and KO-to-next-round gaps. Pure. */
export function reducePacing(phases: readonly number[]): RoundPacing {
  const roundLengths: number[] = [];
  const koGaps: number[] = [];
  let fightStart = -1;
  let koStart = -1;
  let prev = -1;
  phases.forEach((p, t) => {
    if (p !== prev) {
      if (p === RoundPhase.fight) {
        if (koStart >= 0) koGaps.push(t - koStart);
        koStart = -1;
        fightStart = t;
      } else if (p === RoundPhase.ko && fightStart >= 0) {
        roundLengths.push(t - fightStart);
        koStart = t;
        fightStart = -1;
      }
    }
    prev = p;
  });
  return { roundLengths, koGaps };
}

export const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
};

export function measure(seeds: number, baseSeed: number, a: string, b: string, aiLevel: number): object {
  const matches: object[] = [];
  const allLengths: number[] = [];
  const allGaps: number[] = [];
  for (let i = 0; i < seeds; i++) {
    const seed = matchSeed(baseSeed, i);
    const phases: number[] = [];
    const r = runMatch({
      raceA: a, raceB: b, agentA: 'scripted', agentB: 'scripted', seed, level: 1, difficulty: 1, aIsTeam0: true, ruleset: 'arcade', aiLevel,
      onTick: (world) => phases.push(world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] ?? 0),
    });
    const p = reducePacing(phases);
    allLengths.push(...p.roundLengths);
    allGaps.push(...p.koGaps);
    matches.push({ seed, endReason: r.endReason, ticks: r.ticks, roundLengths: p.roundLengths, koGaps: p.koGaps });
  }
  return { a, b, aiLevel, matches, medianRoundLength: median(allLengths), medianKoToNextRound: median(allGaps), rounds: allLengths.length, koGapCount: allGaps.length };
}

/** Strict integer flag: digits only, within [min, max]. Throws a message naming the flag. */
export function parseIntFlag(flag: string, raw: string | undefined, def: number, min: number, max: number): number {
  if (raw === undefined) return def;
  const n = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`--${flag}: expected an integer in ${String(min)}..${String(max)}, got "${raw}"`);
  return n;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { seeds: { type: 'string' }, seed: { type: 'string' }, a: { type: 'string' }, b: { type: 'string' }, 'ai-level': { type: 'string' } } });
  const a = values.a ?? RACES[0] ?? 'lavax';
  const b = values.b ?? RACES[1] ?? 'lavax';
  try {
    const seeds = parseIntFlag('seeds', values.seeds, 6, 1, 10000);
    const seed = parseIntFlag('seed', values.seed, 1, 0, 0x7fffffff);
    const level = parseIntFlag('ai-level', values['ai-level'], 3, 0, 10);
    console.log(JSON.stringify(measure(seeds, seed, a, b, level), null, 1));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(2);
  }
}
