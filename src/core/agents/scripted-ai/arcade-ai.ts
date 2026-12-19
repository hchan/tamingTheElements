import { CcKind } from '../../data/arcade';
import type { Aabb } from '../../math/aabb';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView, ShotView } from '../agent';
import { AI_EASY, AI_HARD, ARCADE_AI_FAR_PX, ARCADE_AI_TAG_BELOW_PM, ARCADE_AI_TAG_MARGIN_PM, type ArcadeAiLevel } from './arcade-ai-knobs';

/**
 * Tables and threat geometry of the Arcade AI layer (`ArcadeTactics`, FUN-DESIGN 2.11, WP-arcade-ai-personalities).
 * Deliberately not re-exported by the scripted-ai barrel, so the bundle inlines them and only tests import them by path.
 * The knob tables, trap, wall/hazard and crowd-control helpers live in arcade-ai-knobs/-trap/-wall/-cc and are re-exported here.
 */

export * from './arcade-ai-knobs';
export * from './arcade-ai-trap';
export * from './arcade-ai-wall';
export * from './arcade-ai-cc';

/**
 * Game ticks until `p` (moving vx, vy per game tick) first overlaps `self`, when that is below `max`; `max` otherwise.
 * Folding over the shots with `max` = ARCADE_AI_LOOKAHEAD + 1 gives the soonest hit.
 */
export function impactIn(self: Aabb, p: ShotView, max: number): number {
  for (let t = 0; t < max; t++) {
    const x = p.x + p.vx * t;
    const y = p.y + p.vy * t;
    if (x < self.x + self.w && x + p.w > self.x && y < self.y + self.h && y + p.h > self.y) return t;
  }
  return max;
}

/** Movement bits from `self` towards `opp` on each axis where their centres are more than half its size apart. */
export function toward(self: Aabb, opp: Aabb): Command {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  return (dx > opp.w / 2 ? Cmd.right : dx < -opp.w / 2 ? Cmd.left : 0) |
    (dy > opp.h / 2 ? Cmd.down : dy < -opp.h / 2 ? Cmd.up : 0);
}

/**
 * Smarter play (FUN-DESIGN 2.21, WP-arcade-ai-smarter): small pure helpers that `ArcadeTactics` composes. Easy uses none.
 */

/** A hit this many game ticks away or fewer is met by a guard reflex (the press then lands inside the 8-tick parry window). */
export const ARCADE_AI_REFLEX_TICKS = 3;
/** Minimum `W.tick` ticks between two guard reflexes (a whiffed parry locks 20 game ticks; this keeps it from mashing). */
export const ARCADE_AI_REFLEX_GAP = 40;
/** Room (px) a sidestep dash needs on its side of the arena before it is taken. */
export const ARCADE_AI_SIDESTEP_ROOM = 140;
/** A ranged hero backs off when the opponent is closer than this (centre to centre, per axis max), a melee hero closes in beyond MELEE_PX. */
export const ARCADE_AI_RANGED_MIN_PX = 200;
export const ARCADE_AI_MELEE_PX = 320;
/** Zoning band (px, larger axis offset): a ranged Zoner or Turtle backs off inside the first and stops walking in at the second (ideas/brainstorm/ranged-heroes-fight-at-melee-range). */
export const ARCADE_AI_ZONE_MIN_PX = 500;
export const ARCADE_AI_ZONE_HOLD_PX = 760;
/** Hard tags out one notch earlier. */
export const ARCADE_AI_HARD_TAG_BELOW_PM = 450;

/** The first of `shots` that hits `self` within `within` game ticks, with the ticks until it does; undefined when none. */
export function soonestShot(self: Aabb, shots: readonly ShotView[], within: number): { readonly shot: ShotView; readonly t: number } | undefined {
  let best: { shot: ShotView; t: number } | undefined;
  let t = within + 1;
  for (const p of shots) {
    const n = impactIn(self, p, t);
    if (n < t) {
      t = n;
      best = { shot: p, t: n };
    }
  }
  return best;
}

/**
 * Guard reflex (1): press guard when a hit is at most ARCADE_AI_REFLEX_TICKS away, the guard is not in use lately
 * (`lastTick` is the `W.tick` of the last reflex, at least ARCADE_AI_REFLEX_GAP ago) and the drawn reflex is on.
 */
export function guardReflex(t: number, tick: number, lastTick: number, armed: boolean): boolean {
  return armed && t <= ARCADE_AI_REFLEX_TICKS && tick - lastTick >= ARCADE_AI_REFLEX_GAP;
}

/**
 * Sidestep (2): the movement bit of a dash that leaves the line of `shot` (a moving shot: sideways of its main axis, away
 * from its centre line, flipped when that side has under ARCADE_AI_SIDESTEP_ROOM px of the playfield `pf`); 0 for a shot
 * that does not move (melee) or when neither side has room.
 */
export function sidestepBit(self: Aabb, shot: ShotView, pf: Aabb): Command {
  if (shot.vx === 0 && shot.vy === 0) return 0;
  const horizontal = Math.abs(shot.vx) >= Math.abs(shot.vy);
  const c = horizontal ? self.y + self.h / 2 - (shot.y + shot.h / 2) : self.x + self.w / 2 - (shot.x + shot.w / 2);
  const lo = horizontal ? Cmd.up : Cmd.left;
  const hi = horizontal ? Cmd.down : Cmd.right;
  const roomLo = horizontal ? self.y - pf.y : self.x - pf.x;
  const roomHi = horizontal ? pf.y + pf.h - self.y - self.h : pf.x + pf.w - self.x - self.w;
  const [first, second, roomFirst, roomSecond] = c >= 0 ? [hi, lo, roomHi, roomLo] : [lo, hi, roomLo, roomHi];
  return roomFirst >= ARCADE_AI_SIDESTEP_ROOM ? first : roomSecond >= ARCADE_AI_SIDESTEP_ROOM ? second : 0;
}

/**
 * Spacing (3): the movement bit that keeps the hero's preferred range along the dominant axis; 0 when it is in range.
 * A ranged hero steps away from an opponent closer than ARCADE_AI_RANGED_MIN_PX (when `pf` leaves room behind it), a melee
 * hero steps in on one farther than ARCADE_AI_MELEE_PX.
 */
export function spacingBit(self: Aabb, opp: Aabb, ranged: boolean, pf: Aabb): Command {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const d = horizontal ? dx : dy;
  const dist = Math.max(Math.abs(dx), Math.abs(dy));
  const towardBit = horizontal ? (d >= 0 ? Cmd.right : Cmd.left) : d >= 0 ? Cmd.down : Cmd.up;
  if (!ranged) return dist > ARCADE_AI_MELEE_PX ? towardBit : 0;
  if (dist >= ARCADE_AI_RANGED_MIN_PX) return 0;
  const awayBit = horizontal ? (d >= 0 ? Cmd.left : Cmd.right) : d >= 0 ? Cmd.up : Cmd.down;
  const room = horizontal
    ? (d >= 0 ? self.x - pf.x : pf.x + pf.w - self.x - self.w)
    : (d >= 0 ? self.y - pf.y : pf.y + pf.h - self.y - self.h);
  return room >= ARCADE_AI_SIDESTEP_ROOM / 2 ? awayBit : 0;
}

/**
 * Zoning (SIM_VERSION 44): `cmd` for a non-Rushdown ranged hero. Closer than ARCADE_AI_ZONE_MIN_PX the step towards the foe along
 * the dominant axis goes, and with no other step the hero backs off (when `pf` leaves room behind it, never
 * from a stunned or rooted foe: `press`); out to ARCADE_AI_ZONE_HOLD_PX the step towards goes (the step across the line stays and
 * lines up a shot); farther out `cmd` is unchanged. 
 */
export function zoneStep(self: Aabb, opp: Aabb, cmd: Command, pf: Aabb, press: boolean): Command {
  if (press || (cmd & (Cmd.primary | Cmd.secondary)) !== 0) return cmd;
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const d = horizontal ? dx : dy;
  const dist = Math.abs(d);
  if (dist >= ARCADE_AI_ZONE_HOLD_PX) return cmd;
  const towardBit = horizontal ? (d >= 0 ? Cmd.right : Cmd.left) : d >= 0 ? Cmd.down : Cmd.up;
  const out = cmd & ~towardBit;
  if (dist >= ARCADE_AI_ZONE_MIN_PX || (out & (Cmd.up | Cmd.down | Cmd.left | Cmd.right)) !== 0) return out;
  const awayBit = horizontal ? (d >= 0 ? Cmd.left : Cmd.right) : d >= 0 ? Cmd.up : Cmd.down;
  const room = horizontal
    ? (d >= 0 ? self.x - pf.x : pf.x + pf.w - self.x - self.w)
    : (d >= 0 ? self.y - pf.y : pf.y + pf.h - self.y - self.h);
  return room >= ARCADE_AI_SIDESTEP_ROOM / 2 ? out | awayBit : out;
}

/**
 * Charge (4): a Rushdown melee hero charges from afar, never into a guard. (Charging in every style at Hard was tried:
 * Zoners and Turtles end the rush overlapped with the foe, where a melee box never hits, and Hard stalemates rose from 12 to 144 of 264.)
 */
export function chargeSensible(rushdown: boolean, oppGuarding: boolean): boolean {
  return rushdown && !oppGuarding;
}

/** Weather (4): an unfavourable element calls its weather; Hard also does when its own HP is under 500 pm. */
export function weatherSensible(level: ArcadeAiLevel, unfavourable: boolean, pm: number): boolean {
  return unfavourable || (level >= AI_HARD && pm < 500);
}

/** Elemental ability (FUN-DESIGN 2.24): a fire hero's Ember once the foe is this close (centre to centre, the larger axis offset). */
export const ARCADE_AI_EMBER_PX = 240;

/**
 * Elemental ability (FUN-DESIGN 2.24), Normal and Hard (Easy never): with the ability ready, Ember (fire) on a stunned
 * foe or one within ARCADE_AI_EMBER_PX, Cleanse (water) when rooted or slowed, Stoneskin (earth) while the foe's super
 * runs or under 500 pm of HP, Gale (air) when the foe is farther than ARCADE_AI_FAR_PX. No draw. `pm` is own HP per
 * mille, `dist` the `centreDist` to the foe.
 */
export function elementalSensible(level: ArcadeAiLevel, a: ArcadeView, pm: number, dist: number): boolean {
  if (level === AI_EASY || a.elemIn !== 0) return false;
  switch (a.elemKind) {
    case 1: return a.oppStun > 0 || dist <= ARCADE_AI_EMBER_PX;
    case 2: if (a.elemTarget !== undefined) return a.elemTarget; // withMagic: water's elemental is Freeze (M7b)
      return (a.selfRooted > 0 || a.selfSlowed) && a.cleanseIn !== 0;
    case 3: return a.oppSuperActive || pm < 500;
    case 4: return dist > ARCADE_AI_FAR_PX;
    case 5: return a.elemTarget === true; // withMagic: void's elemental is Remove, with a foe trap in reach
    default: return false;
  }
}

/**
 * The common Cleanse (ideas/in-progress/elemental-cleanse.md), Normal and Hard (Easy never): ready and the hero is rooted
 * or slowed. With the over-time flag (the optional OT fields are set) also: burning on 2 or more stacks, or bleed on 2 or more stacks, or venom or static while own
 * HP (`hpPm`) is under AI_OT_HURT_PM. No draw.
 */
export const AI_OT_HURT_PM = 600;
export const AI_OT_BURN_STACKS = 2;
export function cleanseSensible(level: ArcadeAiLevel, a: ArcadeView, hpPm = 1000): boolean {
  if (level === AI_EASY || a.cleanseIn !== 0) return false;
  if (a.selfRooted > 0 || a.selfSlowed || a.selfCc?.kind === CcKind.silenced) return true;
  if ((a.selfBurn ?? 0) >= AI_OT_BURN_STACKS || (a.selfBleed ?? 0) >= AI_OT_BURN_STACKS) return true;
  return (a.selfVenom === true || a.selfStatic === true) && hpPm < AI_OT_HURT_PM;
}

/**
 * Tag (4): 0 for no tag, 1 for `Cmd.swap1`, 2 for `Cmd.swap2`: the tag is ready, own HP (pm) is below the level's line
 * and the healthier bench hero (`bench1Pm`, `bench2Pm`; -1: none) is more than ARCADE_AI_TAG_MARGIN_PM above it.
 */
export function tagChoice(level: ArcadeAiLevel, tagIn: number, pm: number, bench1Pm: number, bench2Pm: number): 0 | 1 | 2 {
  const two = bench2Pm > bench1Pm;
  const bench = two ? bench2Pm : bench1Pm;
  const below = level >= AI_HARD ? ARCADE_AI_HARD_TAG_BELOW_PM : ARCADE_AI_TAG_BELOW_PM;
  return tagIn === 0 && pm < below && bench - pm > ARCADE_AI_TAG_MARGIN_PM ? (two ? 2 : 1) : 0;
}

/** Bench heal (support slice B): the bench partner is below this per mille of its max HP (gentler: 500 -> 300, bench-heal-ai-gentler-trigger). */
export const ARCADE_AI_BENCH_HEAL_BELOW_PM = 300;

/** The active hero must see no shot arriving within this many ticks, and no foe within this centre distance, to cast. */
export const ARCADE_AI_BENCH_HEAL_SAFE_FOE_PX = 480;

/** Bench heal (data flag `ARCADE_AI_BENCH_HEAL_ON`): the pool is ready, the partner is below the line and the active hero is safe. */
export function benchHealSensible(level: ArcadeAiLevel, a: ArcadeView, foeDist: number, threat: boolean): boolean {
  if (level === AI_EASY || a.benchHealIn !== 0 || threat) return false;
  return a.partnerPm >= 0 && a.partnerPm < ARCADE_AI_BENCH_HEAL_BELOW_PM && foeDist >= ARCADE_AI_BENCH_HEAL_SAFE_FOE_PX && a.oppStun === 0;
}

/** Heroes whose AI never casts the bench heal (hero-aware retune, bench-heal-ai-hero-aware-retune): empty by default. */
export const ARCADE_AI_BENCH_HEAL_SKIP: readonly string[] = [];

/** Data flag: the scripted AI uses the bench heal. ON after the 64-seed 2v2 GO (max move 2.8pp; see ideas/done/bench-heal-ai-64seed-measure.md). */
export const ARCADE_AI_BENCH_HEAL_ON = Boolean(1);
