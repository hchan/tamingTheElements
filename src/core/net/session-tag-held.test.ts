import { describe, expect, it } from 'vitest';
import { ROUND_TIMER_TICKS, RoundPhase } from '../data/arcade';
import { characterId } from '../data/ids';
import { DEFAULT_SIM_FLAGS } from '../flags';
import { clockHeld, inFight } from '../sim/clock';
import { Cmd } from '../sim/commands';
import { SimEventKind, type SimEvent } from '../sim/events';
import { createMatch, type MatchSetup } from '../sim/match';
import type { SimWorld } from '../sim/world';
import { ARCADE_WORLD_BASE, ArcadeW } from '../sim/state';
import { LockstepSession } from './session';
import type { Transport } from './transport';

/**
 * A Tag the input delay carries into a hit-stop or KO slow motion (online-many-links-check-1227): the sim reads no commands
 * there, so the session stamps the Tag again until one is read.
 */

const setup: MatchSetup = {
  simVersion: 1,
  seed: 0x5eed,
  flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('lavax'), xp: 20 }, { character: characterId('curomo'), xp: 20 }],
  p2: [{ character: characterId('pax'), xp: 20 }, { character: characterId('rokcore'), xp: 20 }],
};

/** The clock stands still for the ticks below this one. */
const FREEZE_END = 40;

/** A match already in its fight phase (the intro refuses every tag), with the clock held until `FREEZE_END`. */
function heldWorld(): SimWorld {
  const world = createMatch(setup);
  world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.round] = 1;
  world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
  world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = ROUND_TIMER_TICKS;
  world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = FREEZE_END;
  return world;
}

/** Two sessions on a perfect link; side 0 presses Tag on the one update that stamps `pressAt`. */
function play(pressAt: number, rollback: boolean): { tags: SimEvent[]; checkpoints: (readonly (readonly [number, number])[])[]; pressed: number } {
  const inbox: [Uint8Array[], Uint8Array[]] = [[], []];
  const link = (side: 0 | 1): Transport => ({ send: (p) => void inbox[side === 0 ? 1 : 0].push(p), receive: () => inbox[side].shift() });
  const peers = ([0, 1] as const).map((side) => {
    return new LockstepSession({ world: heldWorld(), side, transport: link(side), inputDelay: 3, ...(rollback ? { rollbackWindow: 8 } : {}) });
  });
  const tags: SimEvent[] = [];
  let pressed = 0;
  for (let i = 0; i < 120; i++) {
    for (const p of peers) {
      const tag = p.side === 0 && p.nextStampTick === pressAt && pressed === 0;
      const r = p.update(tag ? Cmd.swap1 : 0);
      if (tag && r.inputAccepted) pressed++;
      if (p.side === 0) tags.push(...r.events.filter((e) => e.kind === SimEventKind.tagIn));
    }
  }
  return { tags, checkpoints: peers.map((p) => p.checkpoints()), pressed };
}

describe.each([['rollback', true], ['lockstep', false]] as const)('LockstepSession: a Tag stamped on a held tick (%s)', (_name, rollback) => {
  it('tags on the first tick the sim reads again', () => {
    const { tags, pressed, checkpoints } = play(20, rollback);
    expect(pressed).toBe(1);
    expect(checkpoints[0]?.length).toBeGreaterThan(0);
    expect(checkpoints[1]).toEqual(checkpoints[0]);
    expect(tags).toHaveLength(1);
    expect(tags[0]?.tick).toBeGreaterThanOrEqual(FREEZE_END);
    expect(tags[0]?.tick).toBeLessThan(FREEZE_END + 8);
  });

  it('tags once, at once, when the tick is read', () => {
    const { tags } = play(60, rollback);
    expect(tags.map((e) => e.tick)).toEqual([60]);
  });
});

describe('the freeze this file sets up', () => {
  it('holds the clock', () => {
    const world = heldWorld();
    expect(clockHeld(world.state)).toBe(true);
    expect(inFight(world.state)).toBe(true);
  });
});
