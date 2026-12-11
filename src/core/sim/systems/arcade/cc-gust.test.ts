import { describe, expect, it } from 'vitest';
import { CC_GUST_PUSH_PX, CC_GUST_TICKS, CcBucket, CcKind, CcResist } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import type { SimWorld } from '../../world';
import { applyCc } from './cc';
import { ccHeld, ccLevel } from './cc-state';
import { skipIntro } from './round-testkit';

const ATT = 0;
const VICTIM = 1;

/** Sindarosa (id 0, source) against Pax (id 1, victim); the gust has no hero applier: tests call applyCc. */
function duel(on: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 70, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: on }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 600; s.y[0] = 400; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 400; s.dir[1] = 4;
  return w;
}

const gust = (w: SimWorld): SimEvent[] => {
  const sk = new EventSink(now(w.state));
  applyCc(w, sk, ATT, ATT, VICTIM, CcKind.gusted, CC_GUST_TICKS);
  return [...sk.events];
};

describe('CC gusted (dark slice: a one-shot push away from the source)', () => {
  it('pushes the victim CC_GUST_PUSH_PX away, emits ccStarted, no damage, no hold', () => {
    const w = duel(true);
    const hp = w.state.hp[VICTIM];
    const x = w.state.x[VICTIM] ?? 0;
    const evs = gust(w);
    expect(w.state.x[VICTIM]).toBe(x + CC_GUST_PUSH_PX);
    expect(w.state.y[VICTIM]).toBe(400);
    expect(w.state.hp[VICTIM]).toBe(hp);
    expect(ccHeld(w.state, VICTIM)).toBe(false);
    expect(evs).toMatchObject([{ kind: SimEventKind.ccStarted, cc: CcKind.gusted, level: 0 }]);
  });

  it('is clamped to the arena', () => {
    const w = duel(true);
    const ar = w.arena;
    w.state.x[VICTIM] = ar.x + ar.w - (w.state.w[VICTIM] ?? 0) - 10;
    gust(w);
    expect(w.state.x[VICTIM]).toBe(ar.x + ar.w - (w.state.w[VICTIM] ?? 0));
  });

  it('pushes the other way from the other side', () => {
    const w = duel(true);
    w.state.x[ATT] = 1200;
    gust(w);
    expect(w.state.x[VICTIM]).toBe(900 - CC_GUST_PUSH_PX);
  });

  it('ward: a second gust pushes half, a third is immune and does not move', () => {
    const w = duel(true);
    gust(w);
    expect(ccLevel(w.state, VICTIM, CcBucket.gust)).toBe(1);
    const x = w.state.x[VICTIM] ?? 0;
    expect(gust(w)[0]).toMatchObject({ kind: SimEventKind.ccStarted, level: 1 });
    expect(w.state.x[VICTIM]).toBe(x + (CC_GUST_PUSH_PX >> 1));
    const x2 = w.state.x[VICTIM];
    expect(gust(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.immune });
    expect(w.state.x[VICTIM]).toBe(x2);
  });

  it('flag off: no push, no event', () => {
    const w = duel(false);
    const x = w.state.x[VICTIM];
    expect(gust(w)).toEqual([]);
    expect(w.state.x[VICTIM]).toBe(x);
  });
});
