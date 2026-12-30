import { arcadePlayfield, RoundPhase } from '../../data/arcade';
import { ALL_ABILITIES } from '../../data/abilities-all';
import type { AbilityDefB } from '../../data/abilities-b';
import { CHARACTERS } from '../../data/characters';
import type { Aabb } from '../../math/aabb';
import { DIR8_X, DIR8_Y, dir8FromSigns } from '../../math/dir8';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import { shotSpan, shotTurns } from '../../sim/systems/arcade/aim';
import { centreBox, directionalBox } from '../../sim/systems/melee';
import type { ArcadeView, ObservationView } from '../agent';
import { AI_HARD, AI_NORMAL, toward, type ArcadeAiLevel } from './arcade-ai';
import {
  ARCADE_AI_CLINCH_STRIKE_ON, ARCADE_AI_FIRST_MOVE_ON, ARCADE_AI_LINE_STEP_ON, ARCADE_AI_SHOT_REACH_ON, ARCADE_AI_SHOT_SLACK_PX,
  ARCADE_AI_STRIKE_REACH_ON, ARCADE_AI_STRIKE_SLACK_PX, ARCADE_AI_WALL_NEAR_PX,
} from './arcade-ai-knobs';
import { alignStep, ARCADE_AI_STALE_TICKS, ATTACK, avoidChord, boxesOverlap, diagonalLine, MOVE, rockOnLine, slotReady, stepOf, sweptHits } from './arcade-steer';

/**
 * Four of the five rules of idea computer-uses-every-move-1228 (the fifth, `firstMove`, is arcade-first-move.ts): the computer strikes
 * in a clinch, and does not attack where it cannot hit. All live since SIM_VERSION 189. No draw and no memory, so with a switch off the commands and the
 * random streams are unchanged. The base AI's own press tests (attack.ts, legacy) stay as they are.
 */

/** One switch per rule; the shipped values are the `ARCADE_AI_*_ON` constants in arcade-ai-knobs.ts. */
export interface SharperFixes {
  /** Hard, overlapped with the foe: strike with a ready melee move that lands instead of stepping apart (`clinchStrike`). */
  readonly clinchStrike: boolean;
  /** A first move that is a buff, heal, ring or slowing shot is pressed on its moment (`firstMove`). */
  readonly firstMove: boolean;
  /** No melee press whose real box cannot reach the foe (`dropMisses`). */
  readonly strikeReach: boolean;
  /** No shot that stops short of the foe or flies past it (`dropMisses`); a hero whose first shot stops short walks in (`closeForShot`). */
  readonly shotReach: boolean;
  /** Normal and Hard: a ranged hero the zoning leaves standing off the foe's line steps onto it (`lineStep`). */
  readonly lineStep: boolean;
}

export const SHARPER_DEFAULTS: SharperFixes = {
  clinchStrike: ARCADE_AI_CLINCH_STRIKE_ON,
  firstMove: ARCADE_AI_FIRST_MOVE_ON,
  strikeReach: ARCADE_AI_STRIKE_REACH_ON,
  shotReach: ARCADE_AI_SHOT_REACH_ON,
  lineStep: ARCADE_AI_LINE_STEP_ON,
};

let current: SharperFixes = SHARPER_DEFAULTS;

/** What a new `ArcadeTactics` uses when it is not told otherwise. */
export function sharperFixes(): SharperFixes {
  return current;
}

/** Measurement and test seam, never called by the game: agents built from now on use `on` over the shipped values; none restores them. */
export function overrideSharperFixes(on: Partial<SharperFixes> = {}): void {
  current = { ...SHARPER_DEFAULTS, ...on };
}

const DEFS: readonly AbilityDefB[] = ALL_ABILITIES;
const KITS: ReadonlyMap<string, readonly (AbilityDefB | undefined)[]> = new Map(
  CHARACTERS.map((c) => [c.id, c.abilities.slice(0, 2).map((id) => DEFS.find((d) => d.id === id))]),
);
const CENTRED: ReadonlySet<string> = new Set(['ground-shock', 'hurricane']);
const BUSY = Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.run;
const SLOT_BITS: readonly Command[] = [Cmd.primary, Cmd.secondary];
/** Shot sizes of the `range` and `omni` kinds are fractions of this tile; a `debuff` shot's are px (as the sim's projectile spawn). */
const TILE = 80;

/** The def in ability slot 0 or 1 of `hero`; undefined for an unknown hero. */
export function slotDef(hero: string | undefined, slot: number): AbilityDefB | undefined {
  return hero === undefined ? undefined : KITS.get(hero)?.[slot];
}

const offX = (self: Aabb, opp: Aabb): number => opp.x + opp.w / 2 - (self.x + self.w / 2);
const offY = (self: Aabb, opp: Aabb): number => opp.y + opp.h / 2 - (self.y + self.h / 2);

/** The dir8 an attack sent with `cmd` goes: a held diagonal, else towards the foe (the sim's auto-face); negative on equal centres. */
export function aimOf(self: Aabb, opp: Aabb, cmd: Command): number {
  const [sx, sy] = stepOf(cmd & MOVE);
  if (sx !== 0 && sy !== 0) return dir8FromSigns(sx, sy);
  const dx = offX(self, opp);
  const dy = offY(self, opp);
  return dir8FromSigns(Math.abs(dx) * 2 <= Math.abs(dy) ? 0 : dx, Math.abs(dy) * 2 <= Math.abs(dx) ? 0 : dy);
}

/** Does strike `def` aimed at `dir` put its real box (melee.ts), with its lunge, within `slack` px of `opp`? */
export function strikeLands(def: AbilityDefB, self: Aabb, opp: Aabb, dir: number, slack = 0): boolean {
  const w = def.w ?? 0;
  const h = def.h ?? 0;
  const b = def.centred === true || CENTRED.has(def.id)
    ? { x: self.x - (w - self.w) / 2, y: self.y - (h - self.h) / 2, w, h }
    : (def.fromCentre === true ? centreBox : directionalBox)(dir, self.x, self.y, self.w, self.h, w, h);
  const lunge = Math.max(def.lungePx ?? 0, 0);
  const lx = (DIR8_X[dir] ?? 0) * lunge;
  const ly = (DIR8_Y[dir] ?? 0) * lunge;
  const x = b.x + Math.min(lx, 0) - slack;
  const y = b.y + Math.min(ly, 0) - slack;
  return x < opp.x + opp.w && opp.x < x + b.w + Math.abs(lx) + 2 * slack && y < opp.y + opp.h && opp.y < y + b.h + Math.abs(ly) + 2 * slack;
}

/** Does shot `def` flying straight along `dir` pass within `slack` px of `opp`, before it stops (`hoverStopPx`, px per axis)? */
export function shotLands(def: AbilityDefB, self: Aabb, opp: Aabb, dir: number, slack = 0): boolean {
  const unit = def.kind === 'debuff' ? 1 : TILE;
  const w = (def.w ?? 0) * unit;
  const h = (def.h ?? 0) * unit;
  const turns = shotTurns(def.id); // the sim turns the box along the flight
  const hw = (opp.w + (turns ? shotSpan(w, h, dir) : w)) / 2 + slack;
  const hh = (opp.h + (turns ? shotSpan(h, w, dir) : h)) / 2 + slack;
  const dx = offX(self, opp);
  const dy = offY(self, opp);
  const vx = DIR8_X[dir] ?? 0;
  const vy = DIR8_Y[dir] ?? 0;
  // The boxes touch on an axis between these two travel distances; on an axis the shot does not move along, always or never.
  if ((vx === 0 && Math.abs(dx) >= hw) || (vy === 0 && Math.abs(dy) >= hh)) return false;
  const from = Math.max(0, vx === 0 ? 0 : dx * vx - hw, vy === 0 ? 0 : dy * vy - hh);
  const to = Math.min(vx === 0 ? Infinity : dx * vx + hw, vy === 0 ? Infinity : dy * vy + hh);
  return from < to && from <= (def.hoverStopPx ?? Infinity);
}

/** In the fight, able to act, in a fight that is not stale. `hpChangeAt`: the `W.tick` of the last HP change. */
function acting(view: ObservationView, a: ArcadeView, hpChangeAt: number): boolean {
  return a.phase === RoundPhase.fight && a.selfStun === 0 && !a.superActive && view.self !== undefined && (view.self.flags & EntityFlag.frozen) === 0 &&
    view.tick - hpChangeAt < ARCADE_AI_STALE_TICKS;
}

/** Is the foe near a side wall with `self` on its open side (the wall branch of `wallHold`)? That rule keeps its own gap. */
function pinned(self: Aabb, opp: Aabb): boolean {
  const pf = arcadePlayfield();
  return opp.x - pf.x <= ARCADE_AI_WALL_NEAR_PX ? offX(self, opp) <= 0 : pf.x + pf.w - (opp.x + opp.w) <= ARCADE_AI_WALL_NEAR_PX && offX(self, opp) >= 0;
}

/**
 * Hard: overlapped with the foe away from the side walls, a hero with a ready melee move whose box lands stands and strikes. Runs after the
 * two rules that step apart (`decide` and `wallHold`), so while the moves cool or miss the hero steps apart as before. Its own combo
 * keeps the level's cap, and the Snag slot is left alone.
 */
export function clinchStrike(level: ArcadeAiLevel, hpChangeAt: number, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || level < AI_HARD || (cmd & BUSY) !== 0 || !acting(view, a, hpChangeAt)) return cmd;
  if (a.combo > level * 2 || !boxesOverlap(self, opp) || pinned(self, opp)) return cmd;
  const dir = aimOf(self, opp, 0);
  if (dir < 0) return cmd; // the sim keeps the old aim, unknown here
  for (const [slot, bit] of SLOT_BITS.entries()) {
    const def = slotDef(a.selfHero, slot);
    if (def?.kind !== 'melee' || !slotReady(view, slot, a.snagSlot) || !strikeLands(def, self, opp, dir)) continue;
    return avoidChord(a, (cmd & ~(MOVE | ATTACK)) | bit);
  }
  return cmd;
}

/** `cmd` without the presses that cannot hit: strikes out of reach (`strikes`), shots off every line or stopping short (`shots`). */
export function dropMisses(view: ObservationView, a: ArcadeView, cmd: Command, hpChangeAt: number, strikes: boolean, shots: boolean): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || (cmd & ATTACK) === 0 || !acting(view, a, hpChangeAt)) return cmd;
  const dir = aimOf(self, opp, cmd);
  if (dir < 0) return cmd;
  let out = cmd;
  for (const [slot, bit] of SLOT_BITS.entries()) {
    const def = slotDef(a.selfHero, slot);
    if (def === undefined || slot === a.snagSlot || (cmd & bit) === 0) continue;
    const straight = (def.kind === 'range' || def.kind === 'debuff') && def.steerEveryTicks === undefined;
    const misses = def.kind === 'melee'
      ? strikes && !strikeLands(def, self, opp, dir, ARCADE_AI_STRIKE_SLACK_PX)
      : shots && straight && !shotLands(def, self, opp, dir, ARCADE_AI_SHOT_SLACK_PX);
    if (misses) out &= ~bit;
  }
  return out;
}

/**
 * The walk of a ranged hero whose ready first shot stops short of the foe: `before` (the command the zoning got) with a step towards the
 * foe when it has none, since the zoning (`zoned`) would hold the hero farther off than the shot flies. Any other case: `zoned`.
 */
export function closeForShot(level: ArcadeAiLevel, hpChangeAt: number, view: ObservationView, a: ArcadeView, before: Command, zoned: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  const reach = slotDef(a.selfHero, 0)?.hoverStopPx;
  if (self === undefined || opp === undefined || reach === undefined || level < AI_NORMAL || a.chargeIn !== -1) return zoned;
  if ((zoned & (BUSY | Cmd.secondary)) !== 0 || !slotReady(view, 0, a.snagSlot) || !acting(view, a, hpChangeAt)) return zoned;
  if (Math.max(Math.abs(offX(self, opp)) - opp.w / 2, Math.abs(offY(self, opp)) - opp.h / 2) <= reach) return zoned;
  const walk = before & ~Cmd.primary;
  return (walk & MOVE) !== 0 ? walk : walk | toward(self, opp);
}

/**
 * Normal and Hard: a ranged hero in a lone fight that the zoning (`zone`) leaves with no step and no attack, off the foe's row, column and
 * diagonal, steps across onto the nearer line, unless a rock is in the way of the step or lies between the foe and the spot the walk
 * ends on: `slide` drops every shot along such a line (`rockOnLine`), so the hero would only stand there with its moves ready.
 * A hero with no step to take presses its ready unsteered shot if that would land, with no rock between.
 */
export function lineStep(level: ArcadeAiLevel, hpChangeAt: number, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || level < AI_NORMAL || a.chargeIn !== -1 || a.partnerPm >= 0) return cmd;
  if ((cmd & (BUSY | MOVE | ATTACK)) !== 0 || !acting(view, a, hpChangeAt) || diagonalLine(self, opp) !== 0) return cmd;
  const out = alignStep(self, opp, cmd);
  if (out === cmd) {
    // In line already: nothing to step onto, so press a ready unsteered shot that would land.
    const dir = aimOf(self, opp, 0);
    const def = slotDef(a.selfHero, 0);
    const fire = dir >= 0 && def?.kind === 'range' && def.steerEveryTicks === undefined && slotReady(view, 0, a.snagSlot) && shotLands(def, self, opp, dir) &&
      rockOnLine(self, opp, a.rocks) === undefined;
    return fire ? avoidChord(a, cmd | Cmd.primary) : cmd;
  }
  const [sx, sy] = stepOf(out & MOVE);
  if (a.rocks.some((r) => sweptHits(r, self.x, self.y, self.w, self.h, sx, sy))) return cmd;
  // The walk ends once the offset is half the foe's size (`alignStep`).
  const x = self.x + Math.sign(sx) * (Math.abs(offX(self, opp)) - opp.w / 2);
  const y = self.y + Math.sign(sy) * (Math.abs(offY(self, opp)) - opp.h / 2);
  return rockOnLine({ ...self, x, y }, opp, a.rocks) === undefined ? out : cmd;
}
