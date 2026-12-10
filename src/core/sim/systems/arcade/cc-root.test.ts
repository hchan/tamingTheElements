import { describe, expect, it } from 'vitest';
import { CC_ROOT_TICKS, CcBucket, CcKind, CcResist } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { Cmd } from '../../commands';
import { EventSink, SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ArcadeE } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { applyCc } from './cc';
import { ccLevel } from './cc-state';
import { skipIntro } from './round-testkit';
import { isRooted } from './snag';

const ATT = 0;
const VICTIM = 1;
const rootUntil = (w: SimWorld): number => w.state.arcade[VICTIM * ARCADE_E + ArcadeE.rootUntil] ?? 0;

/** Sindarosa (id 0) against Pax (id 1, the victim), flag on or off. The root has no hero applier: tests call applyCc. */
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

const root = (w: SimWorld): SimEvent[] => {
  const sk = new EventSink(now(w.state));
  applyCc(w, sk, ATT, ATT, VICTIM, CcKind.rooted, CC_ROOT_TICKS);
  return [...sk.events];
};
const run = (w: SimWorld, n: number, cmd = 0): SimEvent[] => {
  const out: SimEvent[] = [];
  const end = now(w.state) + n;
  for (let i = 0; i < n + 200 && now(w.state) < end; i++) out.push(...step(w, [0, cmd]));
  return out;
};

describe('CC rooted (dark slice: the Snag lock reused, no hero applies it)', () => {
  it('roots for CC_ROOT_TICKS and emits ccStarted', () => {
    const w = duel(true);
    const g = now(w.state);
    const evs = root(w);
    expect(rootUntil(w)).toBe(g + CC_ROOT_TICKS);
    expect(isRooted(w.state, VICTIM)).toBe(true);
    expect(evs.filter((e) => e.kind === SimEventKind.ccStarted)).toHaveLength(1);
  });

  it('blocks walking but not attacking', () => {
    const w = duel(true);
    const free = duel(true);
    root(w);
    const x = w.state.x[VICTIM] ?? 0;
    run(w, 10, Cmd.left);
    run(free, 10, Cmd.left);
    expect(w.state.x[VICTIM]).toBe(x);
    expect(free.state.x[VICTIM]).toBeLessThan(x);
    const evs = run(w, 3, Cmd.primary).map((e) => e.kind);
    const evsFree = run(free, 3, Cmd.primary).map((e) => e.kind);
    expect(evs).toEqual(evsFree);
    expect(Array.from(w.state.abil)).toEqual(Array.from(free.state.abil));
  });

  it('expires after its duration', () => {
    const w = duel(true);
    root(w);
    run(w, CC_ROOT_TICKS + 2);
    expect(isRooted(w.state, VICTIM)).toBe(false);
    expect(rootUntil(w)).toBe(0);
  });

  it('ccWard halves a second root and makes a third immune', () => {
    const w = duel(true);
    root(w);
    expect(ccLevel(w.state, VICTIM, CcBucket.root)).toBe(1);
    run(w, CC_ROOT_TICKS + 2);
    const g = now(w.state);
    root(w);
    expect(rootUntil(w)).toBe(g + (CC_ROOT_TICKS >> 1));
    run(w, CC_ROOT_TICKS);
    expect(root(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.immune });
    expect(isRooted(w.state, VICTIM)).toBe(false);
  });

  it('a root on a rooted fighter is refused busy and does not refresh', () => {
    const w = duel(true);
    root(w);
    const until = rootUntil(w);
    run(w, 5);
    expect(root(w)[0]).toMatchObject({ kind: SimEventKind.ccResisted, reason: CcResist.busy });
    expect(rootUntil(w)).toBe(until);
  });

  it('Cleanse removes it', () => {
    const w = duel(true);
    root(w);
    step(w, [0, Cmd.cleanse]);
    expect(isRooted(w.state, VICTIM)).toBe(false);
  });

  it('flag off: no root, no event', () => {
    const w = duel(false);
    expect(root(w)).toEqual([]);
    expect(rootUntil(w)).toBe(0);
  });
});
