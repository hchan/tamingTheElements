import { describe, expect, it } from 'vitest';
import { ARCADE_WORLD_BASE, ArcadeW, createMatch, step, type CharacterId } from '@core/index';
import { arcadeSetup } from './arcade-setup';
import { currentStage, locationName, matchSeed, stagePick, tourFight } from './tour-match';
import { TOUR_STAGES, advance, buildTour, easedStage, startRun, useContinue, type TourRun, type TourStage } from './tour-model';

/**
 * QA r67 compared a Tour card and splash from two different launches (a fresh seed each). This pins that, for one run, the stage the
 * card/splash read (`currentStage`) is the fight the sim really starts: same hero team, same opponents, same round-1 arena element,
 * for every stage and every continue count.
 */
const TEAMS = [
  ['sindarosa', 'pax', 'curomo'],
  ['fiara', 'rokcore', 'curomo'],
  ['curomo', 'pax', 'wispera'],
] as CharacterId[][];
const SEEDS = [0, 5, 21, 0xffffffff];
const KIND = { fire: 1, water: 2, earth: 3, air: 4 } as const;

/** Asserts that the card source equals the fight for `run`; returns the match seed. */
function checkFight(run: TourRun): number {
  const stage = currentStage(run);
  expect(stage).toEqual(easedStage(buildTour(run.hero, run.seed)[run.stage] as TourStage, run.retries ?? 0));
  const seed = matchSeed(run, stage);
  const setup = arcadeSetup(stagePick(run, stage), seed);
  expect(setup.p1.map((m) => m.character)).toEqual(run.hero);
  expect(setup.p2.map((m) => m.character)).toEqual(stage.opponents);
  const world = createMatch(setup);
  step(world, [0, 0]);
  const kind = world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] as number;
  if (run.stage === TOUR_STAGES - 1) {
    expect(stage.location).toBe('void');
    expect(stage.opponents).toEqual(['eternal-void']);
    // the sim has no void floor kind: it draws a random element and the view paints the Void's own floor over it (src/game/fx/void-floor.ts)
    expect(kind).toBeGreaterThanOrEqual(1);
    expect(kind).toBeLessThanOrEqual(4);
  } else {
    expect(kind).toBe(KIND[stage.terrain as keyof typeof KIND]);
  }
  return seed;
}

describe('tour card == fight', () => {
  it('every stage and continue count starts the fight the card shows', () => {
    for (const team of TEAMS) {
      for (const seed of SEEDS) {
        const ladder = buildTour(team, seed);
        for (let i = 0; i < TOUR_STAGES; i++) {
          const base = startRun(team, seed);
          const seeds = [3, 2, 1, 0].map((c) => {
            const run: TourRun = { ...base, stage: i, continues: c, retries: 3 - c };
            expect(currentStage(run)).toEqual(easedStage(ladder[i] as TourStage, 3 - c));
            return checkFight(run);
          });
          // a continue re-rolls the match seed, never the place or the opponents
          expect(seeds[0]).not.toBe(seeds[1]);
        }
      }
    }
  });

  it('holds along a real playthrough with a loss and a continue', () => {
    let run = startRun(TEAMS[0] as CharacterId[], 42);
    checkFight(run);
    for (let i = 0; i < 3; i++) {
      run = advance(run, true);
      checkFight(run);
    }
    run = useContinue(advance(run, false));
    checkFight(run);
    while (run.stage < TOUR_STAGES - 1) {
      run = advance(run, true);
      checkFight(run);
    }
    expect(run.stage).toBe(TOUR_STAGES - 1);
  });
});

describe('tourFight', () => {
  it('is the stage, pick and match seed of the run, and names the Void', () => {
    for (const stage of [0, 4, TOUR_STAGES - 1]) {
      const run: TourRun = { ...startRun(TEAMS[0] as CharacterId[], 42), stage, continues: 2 };
      const s = currentStage(run);
      expect(tourFight(run)).toEqual({ stage: s, pick: stagePick(run, s), seed: matchSeed(run, s) });
    }
    const last = currentStage({ ...startRun(TEAMS[0] as CharacterId[], 42), stage: TOUR_STAGES - 1 });
    expect(locationName(last)).toBe('The Eternal Void');
    expect(locationName(currentStage(startRun(TEAMS[0] as CharacterId[], 42)))).toMatch(/^(Fire|Water|Earth|Air)$/);
  });
});
