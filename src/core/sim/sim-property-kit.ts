import fc from 'fast-check';
import { vi } from 'vitest';
import type { ChapterNumber } from '../data/chapters';
import { LEGACY_CHARACTERS } from '../data/characters';
import { CMD_MAX } from './commands';
import { hash } from './hash';
import { createMatch, type MatchSetup } from './match';
import { EntityFlag, EntityKind, MAX_ENTITIES, World, cooldownIdx } from './state';
import { step } from './step';
import { isArcade, isFrozen, now } from './clock';
import { BUFFER_TICKS } from '../data/arcade';
import { PRESS_BITS, pressAge } from './systems/arcade/buffer';
import { skipIntro } from './systems/arcade/round-testkit';
import { type SimEvent } from './events';
import type { SimWorld } from './world';
import { cooldowns, checkInvariants } from './sim-property-checks';

// Core has no Node types; the tests only read the environment.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };

/** Property runs per test: small for PRs, large when SIM_FUZZ_RUNS is set (nightly). */
export const RUNS = Number(process.env['SIM_FUZZ_RUNS'] ?? '') || 25;
export const MAX_TICKS = Number(process.env['SIM_FUZZ_TICKS'] ?? '') || 300;
/** Pinned seed in CI so failures reproduce; override with FC_SEED. */
export const SEED = Number(process.env['FC_SEED'] ?? '') || 0x7a11;
export const FC = { numRuns: RUNS, seed: SEED } as const;
vi.setConfig({ testTimeout: RUNS > 100 ? 900_000 : 60_000 });

export const rosterArb = fc.array(
  fc.record({
    character: fc.constantFrom(...LEGACY_CHARACTERS.map((c) => c.id)),
    xp: fc.integer({ min: 0, max: 400 }),
  }),
  { minLength: 1, maxLength: 4 },
);

export const setupArb: fc.Arbitrary<MatchSetup> = fc.record({
  simVersion: fc.constant(1),
  seed: fc.integer({ min: 0, max: 0xffffffff }),
  flags: fc.record({
    experimentalRunBoost: fc.boolean(),
    experimentalRunStunBreak: fc.boolean(),
    elementalAdvantage: fc.boolean(),
    testerCapture: fc.constant(false),
    rulesetArcade: fc.boolean(),
    walkAboveActionBar: fc.constant(false),
    walkSwapInPlace: fc.boolean(),
    withCrowdControl: fc.boolean(),
    withMagic: fc.boolean(),
    withOverTime: fc.boolean(),
    withSummons: fc.constant(false),
    withWeather: fc.constant(false),
    xTrainingHitStun: fc.constant(false),
    yAssist: fc.constant(false),
    zSuperComboCap: fc.boolean(),
  }),
  chapter: fc.constantFrom<ChapterNumber>(1, 2, 3, 4, 5),
  difficulty: fc.constantFrom(0.25, 0.66, 0.85, 1, 1.12, 1.5),
  p1: rosterArb,
  p2: rosterArb,
});

export const cmdArb = fc.integer({ min: 0, max: CMD_MAX });
export const cmdsArb = fc.array(fc.tuple(cmdArb, cmdArb), { minLength: 1, maxLength: MAX_TICKS });
/** Held-key style input: long runs of the same command, like a real player. */
export const stickyArb = fc
  .array(fc.tuple(fc.integer({ min: 1, max: 40 }), cmdArb, cmdArb), { minLength: 1, maxLength: 20 })
  .map((runs) =>
    runs.flatMap(([n, a, b]) => Array.from({ length: n }, (): [number, number] => [a, b])),
  );
export const inputsArb = fc.oneof(cmdsArb, stickyArb);

export type Cmds = readonly (readonly [number, number])[];

/**
 * Steps tapped inputs and checks every cast of team 0's primary and secondary: a cast on a tick whose raw command lacks
 * the button (a buffered cast) needs a press that no cast or chord used yet, at most BUFFER_TICKS game ticks old.
 * Returns the number of buffered casts.
 */
export function bufferedCasts(setup: MatchSetup, inputs: Cmds): number {
  // Straight into the fight: most tap sequences are shorter than the 91-tick round intro (FUN-DESIGN 2.10).
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  const armed = [false, false];
  const pressedAt = [0, 0];
  let prev = 0;
  let count = 0;
  const team0Cds = (k: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < MAX_ENTITIES; i++) {
      const char =
        s.kind[i] === EntityKind.character && ((s.flags[i] ?? 0) & EntityFlag.alive) !== 0;
      out.push(char && s.team[i] === 0 ? (s.abil[cooldownIdx(i, k)] ?? 0) : 0);
    }
    return out;
  };
  for (const [a, b] of inputs) {
    const g = now(s);
    const before = [team0Cds(0), team0Cds(1)];
    const rise = a & ~prev;
    prev = a;
    for (const k of [0, 1]) {
      if ((rise & (PRESS_BITS[k] ?? 0)) !== 0) {
        armed[k] = true;
        pressedAt[k] = g;
      }
    }
    step(world, [a, b]);
    for (const k of [0, 1]) {
      const cast = team0Cds(k).some((v, i) => v !== before[k]?.[i]);
      if (cast && (a & (PRESS_BITS[k] ?? 0)) === 0) {
        if (!isArcade(s))
          throw new Error(
            `Classic cast of slot ${String(k)} without its button at game tick ${String(g)}`,
          );
        if (armed[k] !== true || g - (pressedAt[k] ?? 0) > BUFFER_TICKS)
          throw new Error(`stale or reused press ${String(k)} at ${String(g)}`);
        count++;
      }
      if (cast || (isArcade(s) && pressAge(s, 0, k) < 0)) armed[k] = false;
    }
  }
  return count;
}

export function runInputs(
  setup: MatchSetup,
  inputs: Cmds,
  check = true,
  prep?: (w: SimWorld) => void,
): { world: SimWorld; hashes: number[]; events: SimEvent[][] } {
  const world = createMatch(setup);
  prep?.(world);
  const hashes: number[] = [];
  const events: SimEvent[][] = [];
  let prevCd = cooldowns(world);
  for (const [a, b] of inputs) {
    const tick = world.state.world[World.tick] ?? 0;
    const wasFrozen = isFrozen(world.state);
    const ev = step(world, [a, b]);
    if (check) {
      checkInvariants(world, tick, ev, wasFrozen);
      const cd = cooldowns(world);
      cd.forEach((v, i) => {
        // Cooldown deadlines only ever move forward (a new cast sets tick + cooldown).
        if (v < (prevCd[i] ?? 0))
          throw new Error(`tick ${String(tick)}: cooldown ${String(i)} went backwards`);
      });
      prevCd = cd;
    }
    hashes.push(hash(world.state));
    events.push([...ev]);
  }
  return { world, hashes, events };
}
