import { describe, expect, it } from 'vitest';
import {
  characterId, createMatch, DEFAULT_SIM_FLAGS, encodePacket, LockstepSession, ROLLBACK_WINDOW, seedSfc32, SimEventKind,
  type MatchSetup, type SimWorld, type Transport,
} from '@core/index';
import { detectMatchEnd } from './arena-match-end';

/**
 * The games stop agreeing on the knockout tick itself (online-desync-last-tick-record-1230): the opponent ended first, its
 * final hash is already here, and the update that steps our knockout also finds the difference. That is no match end,
 * or the result would be recorded as a win for a fight that is out of step.
 */

const rand = seedSfc32(1230, 'test');
const HEROES = ['lavax', 'pax'] as const;
const CASES = Array.from({ length: 12 }, (_, i) => ({
  seed: rand.nextU32(),
  side: (i % 2) as 0 | 1,
  rollback: i % 4 < 2,
  hero: HEROES[rand.nextU32() % 2] ?? 'lavax',
  wrong: i < 8,
}));

function setup(seed: number, hero: (typeof HEROES)[number]): MatchSetup {
  const pick = { character: characterId(hero), xp: 20 };
  return { simVersion: 1, seed, flags: DEFAULT_SIM_FLAGS, chapter: 1, difficulty: 1, p1: [pick], p2: [pick] };
}

/** A fight that is over on its first tick: the given side has no health left. */
function nearlyOver(s: MatchSetup, loser: 0 | 1): SimWorld {
  const world = createMatch(s);
  for (let id = 0; id < world.state.hp.length; id++) if (world.state.team[id] === loser) world.state.hp[id] = 0;
  return world;
}

function firstTick(s: MatchSetup, side: 0 | 1, rollback: boolean, hashes: { tick: number; hash: number }[]) {
  const inbox: Uint8Array[] = [encodePacket({ match: 0, flags: 0, ack: 0, firstTick: 0, inputs: [0], hashes })];
  const t: Transport = { send: () => undefined, receive: () => inbox.shift() };
  const session = new LockstepSession({
    world: nearlyOver(s, (1 - side) as 0 | 1), side, transport: t, adaptive: false, inputDelay: 0,
    ...(rollback ? { rollbackWindow: ROLLBACK_WINDOW } : {}),
  });
  const r = session.update(0);
  return { session, r };
}

describe('a knockout on the same update that finds the games out of step', () => {
  it.each(CASES)('seed $seed, side $side, rollback $rollback, wrong hash $wrong', ({ seed, side, rollback, hero, wrong }) => {
    const s = setup(seed, hero);
    const clean = firstTick(s, side, rollback, []);
    const mine = clean.session.checkpoints().find(([tick]) => tick === 1);
    expect(clean.r.events.some((e) => e.kind === SimEventKind.matchEnded), 'the fight ends at once').toBe(true);
    expect(mine).toBeDefined();
    const { session, r } = firstTick(s, side, rollback, [{ tick: 1, hash: ((mine?.[1] ?? 0) ^ (wrong ? 1 : 0)) >>> 0 }]);
    expect(r.stepped).toBe(true);
    expect(session.status).toBe(wrong ? 'desync' : 'ended');
    const outcome = detectMatchEnd(r.events, session);
    expect(outcome === undefined).toBe(wrong);
  });
});
