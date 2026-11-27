import { characterId } from '../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../flags';
import { type MatchSetup } from '../../sim/match';
import { type ArcadeView, type FighterView, type ObservationView, type ShotView } from '../agent';
import { ArcadeTactics } from './arcade';

export const SETUP: MatchSetup = {
  simVersion: 1,
  seed: 11,
  flags: DEFAULT_SIM_FLAGS,
  chapter: 1,
  difficulty: 1,
  p1: [{ character: characterId('sindarosa'), xp: 1 }],
  p2: [{ character: characterId('lavax'), xp: 1 }],
};

export function fighter(x: number, y: number, flags = 1): FighterView {
  return { id: 0, x, y, w: 80, h: 80, hp: 100, maxHp: 100, flags, alive: true };
}

export const FREE: ArcadeView = {
  meter: 0, oppMeter: 0, selfStun: 0, oppStun: 0, freeze: 0, combo: 0, oppCombo: 0, superActive: false, superId: 0, prevCmd: 0,
  primaryAge: -1, secondaryAge: -1, phase: 1, shots: [], dashIn: 0, weatherIn: 0, chargeIn: -1, weatherCharge: 1000, tagIn: 0, partnerPm: -1, partner2Pm: -1, rocks: [],
  snagSlot: -1, oppGuarding: false, oppRooted: 0, oppRootImmune: 0, traps: [], trapIn: 0, trapCount: 0, fireShot: false, elemKind: 0, elemIn: -1, cleanseIn: 1, selfRooted: 0, selfSlowed: false, oppSuperActive: false, hazard: undefined,
};

export function view(arcade: Partial<ArcadeView> | undefined, tick = 0, self = fighter(200, 300), opp = fighter(700, 300)): ObservationView {
  return {
    side: 0, tick, self, opponent: opp, cooldowns: [0, 0, 0, 0], matchSeed: 0,
    ...(arcade !== undefined && { arcade: { ...FREE, ...arcade } }),
  };
}

/** A shot `ticks` game ticks from hitting the default `self` (fighter(200, 300)), flying left along its row at 8 px per tick. */
export function shotIn(ticks: number): ShotView {
  return { x: 279 + 8 * ticks, y: 330, w: 20, h: 20, vx: -8, vy: 0 };
}

/** The memory part of `ArcadeTactics.save()`. */
export const mem = (t: ArcadeTactics): number[] => (t.save() as { mem: number[] }).mem;
