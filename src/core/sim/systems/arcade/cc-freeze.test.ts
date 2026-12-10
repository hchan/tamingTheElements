import { describe, expect, it } from 'vitest';
import { CC_FREEZE_BREAK_PM, CC_FREEZE_TICKS, CcBucket, CcEnd, CcKind, CcResist } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { hasStatus, StatusId } from '../status';
import { applyCc, ccOnHit, cleanseCc, cleansableCc } from './cc';
import { ccHeld, ccLevel } from './cc-state';
import { skipIntro } from './round-testkit';

const ATT = 0;
const VICTIM = 1;

/** Sindarosa (id 0) against Pax (id 1, the victim), flag on or off. The freeze has no hero applier: tests call applyCc. */
function duel(on: boolean): SimWorld {
  const setup: MatchSetup = {
    simVersion: 70, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withCrowdControl: on }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  };
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 300; s.dir[1] = 4;
  return w;
}

const freeze = (w: SimWorld): SimEvent[] => {
  const sk = new EventSink(now(w.state));
  applyCc(w, sk, ATT, ATT, VICTIM, CcKind.frozen, CC_FREEZE_TICKS);
  return [...sk.events];
};
const run = (w: SimWorld, n: number, cmd = 0): SimEvent[] => {
  const out: SimEvent[] = [];
  const end = now(w.state) + n;
  for (let i = 0; i < n + 200 && now(w.state) < end; i++) out.push(...step(w, [0, cmd]));
  return out;
};
/** A landed hit of base damage 10 on the victim: the damage multiplier (per mille) and the CC events it caused. */
const hit = (w: SimWorld): { pm: number; evs: SimEvent[] } => {
  const sk = new EventSink(now(w.state));
  const pm = ccOnHit(w, sk, ATT, VICTIM, 10, false).bonusPm;
  return { pm, evs: [...sk.events] };
};

describe('CC frozen (dark slice: a hard hold that the next hit breaks for bonus damage)', () => {
  it('applies: status, hold, ccStarted', () => {
    const w = duel(true);
    const evs = freeze(w);
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(true);
    expect(ccHeld(w.state, VICTIM)).toBe(true);
    expect(evs.filter((e) => e.kind === SimEventKind.ccStarted)).toHaveLength(1);
  });

  it('holds: no walking', () => {
    const w = duel(true);
    const free = duel(true);
    freeze(w);
    const x = w.state.x[VICTIM] ?? 0;
    run(w, 10, Cmd.left);
    run(free, 10, Cmd.left);
    expect(w.state.x[VICTIM]).toBe(x);
    expect(free.state.x[VICTIM]).toBeLessThan(x);
  });

  it('expires after CC_FREEZE_TICKS with ccEnded expired', () => {
    const w = duel(true);
    freeze(w);
    const evs = run(w, CC_FREEZE_TICKS + 2);
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(false);
    expect(evs.filter((e) => e.kind === SimEventKind.ccEnded)).toMatchObject([{ reason: CcEnd.expired, cc: CcKind.frozen }]);
  });

  it('the next landed hit breaks it with bonus damage; a 0-damage hit does not', () => {
    const w = duel(true);
    freeze(w);
    const sk = new EventSink(now(w.state));
    expect(ccOnHit(w, sk, ATT, VICTIM, 0, false).bonusPm).toBe(1000);
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(true);
    const { pm, evs } = hit(w);
    expect(pm).toBe(CC_FREEZE_BREAK_PM);
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(false);
    expect(evs).toMatchObject([{ kind: SimEventKind.ccEnded, reason: CcEnd.shattered, cc: CcKind.frozen }]);
    expect(hit(w).pm).toBe(1000); // already broken: no second bonus
  });

  it('ward halves a second freeze and makes a third immune', () => {
    const w = duel(true);
    freeze(w);
    expect(ccLevel(w.state, VICTIM, CcBucket.freeze)).toBe(1);
    run(w, CC_FREEZE_TICKS + 2);
    const evs = freeze(w);
    expect(evs[0]).toMatchObject({ kind: SimEventKind.ccStarted, ticks: CC_FREEZE_TICKS >> 1, level: 1 });
    run(w, CC_FREEZE_TICKS);
    expect(freeze(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.immune });
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(false);
  });

  it('a freeze on a frozen fighter is refused busy', () => {
    const w = duel(true);
    freeze(w);
    expect(freeze(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.busy });
  });

  it('Cleanse removes it', () => {
    const w = duel(true);
    freeze(w);
    // A held fighter cannot press its own Cleanse (hard CC), so the effect is called directly, as an ally's cleanse would.
    expect(cleansableCc(w.state, VICTIM)).toBe(1);
    const sk = new EventSink(now(w.state));
    expect(cleanseCc(w, sk, VICTIM)).toBe(1);
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(false);
    expect(sk.events).toMatchObject([{ kind: SimEventKind.ccEnded, reason: CcEnd.cleansed }]);
  });

  it('flag off: no freeze, no event, no bonus', () => {
    const w = duel(false);
    expect(freeze(w)).toEqual([]);
    expect(hasStatus(w.state, VICTIM, StatusId.frozen)).toBe(false);
    expect(hit(w).pm).toBe(1000);
  });
});
