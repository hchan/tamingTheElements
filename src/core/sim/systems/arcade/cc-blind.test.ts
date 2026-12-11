import { describe, expect, it } from 'vitest';
import { CC_BLIND_DIR_OFFSET, CC_BLIND_TICKS, CcBucket, CcEnd, CcKind, CcResist } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import { hasStatus, StatusId } from '../status';
import type { SimWorld } from '../../world';
import { applyCc } from './cc';
import { blindDir, ccLevel, isBlinded } from './cc-state';
import { skipIntro } from './round-testkit';

const FIGHTER = 0;
const OTHER = 1;

/** Sindarosa (id 0, ranged) against Pax (id 1), flag on or off. The blind has no hero applier: tests call applyCc. */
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

const blind = (w: SimWorld): SimEvent[] => {
  const sk = new EventSink(now(w.state));
  applyCc(w, sk, OTHER, OTHER, FIGHTER, CcKind.blinded, CC_BLIND_TICKS);
  return [...sk.events];
};
const run = (w: SimWorld, n: number): SimEvent[] => {
  const out: SimEvent[] = [];
  const end = now(w.state) + n;
  for (let i = 0; i < n + 200 && now(w.state) < end; i++) out.push(...step(w, [0, 0]));
  return out;
};
const blinded = (w: SimWorld): boolean => hasStatus(w.state, FIGHTER, StatusId.blinded);
/** Dir8 of the fighter's first bullet after one primary press, or -1 when none flew. */
function shotDir(w: SimWorld): number {
  step(w, [Cmd.primary, 0]);
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (w.state.kind[id] === EntityKind.projectile && w.state.owner[id] === FIGHTER) return w.state.dir[id] ?? -1;
  }
  return -1;
}

describe('CC blinded (dark slice: no hero applies it)', () => {
  it('blinds for CC_BLIND_TICKS and emits ccStarted', () => {
    const w = duel(true);
    const evs = blind(w);
    expect(blinded(w)).toBe(true);
    expect(isBlinded(w.state, FIGHTER)).toBe(true);
    expect(evs).toMatchObject([{ kind: SimEventKind.ccStarted, cc: CcKind.blinded, ticks: CC_BLIND_TICKS }]);
  });

  it('turns the aimed shot by CC_BLIND_DIR_OFFSET steps', () => {
    const base = shotDir(duel(true));
    expect(base).toBeGreaterThanOrEqual(0);
    const w = duel(true);
    blind(w);
    expect(shotDir(w)).toBe((base + CC_BLIND_DIR_OFFSET) & 7);
  });

  it('break-the-rule proof: an unblinded fighter keeps its aim, and blindness is what changes it', () => {
    const base = shotDir(duel(true));
    const w = duel(true);
    expect(blindDir(w.state, FIGHTER, base)).toBe(base);
    blind(w);
    expect(blindDir(w.state, FIGHTER, base)).not.toBe(base);
    expect(blindDir(w.state, OTHER, base)).toBe(base);
  });

  it('expires after its duration with ccEnded expired', () => {
    const w = duel(true);
    blind(w);
    const out = run(w, CC_BLIND_TICKS + 2);
    expect(blinded(w)).toBe(false);
    expect(out.find((e) => e.kind === SimEventKind.ccEnded)).toMatchObject({ cc: CcKind.blinded, reason: CcEnd.expired });
  });

  it('ccWard halves a second blind and makes a third immune', () => {
    const w = duel(true);
    blind(w);
    expect(ccLevel(w.state, FIGHTER, CcBucket.blind)).toBe(1);
    run(w, CC_BLIND_TICKS + 2);
    expect(blind(w)).toMatchObject([{ kind: SimEventKind.ccStarted, ticks: CC_BLIND_TICKS >> 1 }]);
    run(w, CC_BLIND_TICKS);
    expect(blinded(w)).toBe(false);
    expect(blind(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.immune });
    expect(blinded(w)).toBe(false);
  });

  it('a blind on a blinded fighter is refused busy', () => {
    const w = duel(true);
    blind(w);
    expect(blind(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.busy });
  });

  it('Cleanse removes it', () => {
    const w = duel(true);
    blind(w);
    step(w, [Cmd.cleanse, 0]);
    expect(blinded(w)).toBe(false);
  });

  it('flag off: no blind, no event, the shot is unchanged', () => {
    const w = duel(false);
    expect(blind(w)).toEqual([]);
    expect(blinded(w)).toBe(false);
    expect(shotDir(w)).toBe(shotDir(duel(true)));
  });
});
