import { ALL_ABILITIES } from '../../data/abilities-all';
import type { AbilityDefB } from '../../data/abilities-b';
import { CHARACTERS } from '../../data/characters';
import type { AbilityDef } from '../../data/types';
import type { Aabb } from '../../math/aabb';
import { Cmd, type Command } from '../../sim/commands';
import {
  ARCADE_AI_BUFF_WALK_EDGE_PX, ARCADE_AI_BUFF_WALK_FAR_PX, ARCADE_AI_BUFF_WALK_ON, ARCADE_AI_ROCK_ROOM_ON, ARCADE_AI_SNAG_ROOM_ON, ARCADE_AI_WALL_REACH_ON, ARCADE_AI_WALL_NEAR_PX,
} from './arcade-ai-knobs';
import type { RockView } from '../agent';
import { rockOnLine } from './arcade-steer';
import { isInMeleeRange, type MeleeReach } from './attack';

/**
 * The four rules of idea computer-opponent-stands-still-1227 (a computer hero that stands still, presses into a wall or paces
 * behind a rock), live since SIM_VERSION 185. Pure geometry: no draw and no memory, so with every switch off the AI's commands and random
 * streams are those of SIM_VERSION 184.
 */

/** One switch per rule; the shipped values are the `ARCADE_AI_*_ON` constants in arcade-ai-knobs.ts. */
export interface StandStillFixes {
  /** A hero whose first ability neither shoots nor strikes walks to where its second one lands (`withBuffWalk`). */
  readonly buffWalk: boolean;
  /** Hard holds a pinned foe only from where a strike reaches it, and never presses on into a wall (`reachHold`). */
  readonly wallReach: boolean;
  /** The step away before a Snag throw goes where there is room for it (`snagApart`). */
  readonly snagRoom: boolean;
  /** The walk round a rock never picks a side the hero is too big for (`rockSideFits`). */
  readonly rockRoom: boolean;
}

export const STAND_STILL_DEFAULTS: StandStillFixes = {
  buffWalk: ARCADE_AI_BUFF_WALK_ON,
  wallReach: ARCADE_AI_WALL_REACH_ON,
  snagRoom: ARCADE_AI_SNAG_ROOM_ON,
  rockRoom: ARCADE_AI_ROCK_ROOM_ON,
};

let current: StandStillFixes = STAND_STILL_DEFAULTS;

/** What a new `ArcadeTactics` uses when it is not told otherwise. */
export function standStillFixes(): StandStillFixes {
  return current;
}

/**
 * Measurement and test seam, never called by the game: agents built from now on use `on` over the shipped values; an empty or
 * absent `on` restores them.
 */
export function overrideStandStillFixes(on: Partial<StandStillFixes> = {}): void {
  current = { ...STAND_STILL_DEFAULTS, ...on };
}

const SIDEWAYS = Cmd.left | Cmd.right;
const UPRIGHT = Cmd.up | Cmd.down;
const WAYS: readonly Command[] = [Cmd.left, Cmd.right, Cmd.up, Cmd.down];

/** Melee kinds without the `centred` field whose box is centred on the hero (as `EXPLOSION_MELEE` in index.ts). */
const CENTRED_MELEE: ReadonlySet<string> = new Set(['ground-shock', 'hurricane']);
const DEFS: readonly AbilityDef[] = ALL_ABILITIES;

/** The defs of the first two abilities of `hero` (empty for an unknown one). */
function firstTwo(hero: string | undefined): readonly AbilityDef[] {
  const ids: readonly string[] = CHARACTERS.find((c) => c.id === hero)?.abilities.slice(0, 2) ?? [];
  return ids.map((id) => DEFS.find((d) => d.id === id)).filter((d) => d !== undefined);
}

/** Does strike `def` pass the AI's own press test (`isInMeleeRange`) from `self` on `opp`, with `spare` px left over? */
function strikes(def: AbilityDef, self: Aabb, opp: Aabb, spare = 0): boolean {
  const reach: MeleeReach = (def as AbilityDefB).centred === true || CENTRED_MELEE.has(def.id) ? 'explosion' : 'directional';
  const cut = reach === 'explosion' ? spare * 2 : spare;
  return isInMeleeRange(self, opp, (def.w ?? 0) - cut, (def.h ?? 0) - cut, reach);
}

/** The movement bits towards (`dx`, `dy`), leaving out an axis within `near` px. */
function axisBits(dx: number, dy: number, near = 0): Command {
  return (Math.abs(dx) <= near ? 0 : dx > 0 ? Cmd.right : Cmd.left) | (Math.abs(dy) <= near ? 0 : dy > 0 ? Cmd.down : Cmd.up);
}

/**
 * The walk of a hero whose first ability is neither a shot nor a strike (a buff, heal, omni or debuff), which the base AI leaves
 * without one: the movement bits that bring its second ability to bear, or 0 for every other hero and once it stands well.
 * A strike: walk at the foe until the press test passes (it compares the top-left corners, so the walk does too). A shot: step onto
 * the foe's row or column, whichever is nearer, and walk in from beyond ARCADE_AI_BUFF_WALK_FAR_PX. With one of `rocks` across
 * that line but not the other, it walks to the other; in line with a rock between, it steps along the longer axis.
 */
export function buffWalk(hero: string | undefined, self: Aabb, opp: Aabb, rocks: readonly RockView[] = []): Command {
  const [first, second] = firstTwo(hero);
  if (first === undefined || second === undefined || first.kind === 'range' || first.kind === 'melee') return 0;
  const edge = ARCADE_AI_BUFF_WALK_EDGE_PX;
  if (second.kind === 'melee') return strikes(second, self, opp, edge) ? 0 : axisBits(opp.x - self.x, opp.y - self.y, edge);
  if (second.kind !== 'range') return 0;
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const offLine = ax > opp.w / 2 - edge && ay > opp.h / 2 - edge;
  if (rocks.length > 0) {
    const cut = (x: number, y: number): boolean => rockOnLine({ x, y, w: self.w, h: self.h }, opp, rocks) !== undefined;
    if (offLine) {
      // Where the walk onto the row, and onto the column, would end.
      const rowCut = cut(self.x, self.y + Math.sign(dy) * Math.max(0, ay - (opp.h / 2 - edge)));
      const colCut = cut(self.x + Math.sign(dx) * Math.max(0, ax - (opp.w / 2 - edge)), self.y);
      if (ay <= ax ? rowCut && !colCut : colCut && !rowCut) return ay <= ax ? axisBits(dx, 0) : axisBits(0, dy);
    } else if (cut(self.x, self.y)) return ay <= ax ? axisBits(dx, 0) : axisBits(0, dy);
  }
  if (offLine) return ay <= ax ? axisBits(0, dy) : axisBits(dx, 0);
  if (Math.max(ax, ay) <= ARCADE_AI_BUFF_WALK_FAR_PX) return 0;
  return ax >= ay ? axisBits(dx, 0) : axisBits(0, dy);
}

/** The base command of a hero that has nothing to press and nowhere to walk, with `buffWalk` added; any other command as it is. */
export function withBuffWalk(hero: string | undefined, self: Aabb, opp: Aabb, base: Command, rocks: readonly RockView[] = []): Command {
  return (base & (SIDEWAYS | UPRIGHT | Cmd.primary | Cmd.secondary)) !== 0 ? base : base | buffWalk(hero, self, opp, rocks);
}

/** Do the rocks change the step of `buffWalk`? */
export function buffDetour(hero: string | undefined, self: Aabb, opp: Aabb, rocks: readonly RockView[]): boolean {
  return rocks.length > 0 && buffWalk(hero, self, opp, rocks) !== buffWalk(hero, self, opp);
}

/** Px between `self` and the wall of `pf` in the direction of `bit`. */
function wallRoom(self: Aabb, bit: Command, pf: Aabb): number {
  if (bit === Cmd.left) return self.x - pf.x;
  if (bit === Cmd.right) return pf.x + pf.w - (self.x + self.w);
  return bit === Cmd.up ? self.y - pf.y : pf.y + pf.h - (self.y + self.h);
}

/** A back-off step this long (px) must keep the foe in reach, or the hero stands instead. */
const BACK_OFF_PX = 8;

/** Does the box of strike `def`, cast sideways from the edge of `self` (`directionalBox`, melee.ts), land on `opp` `gap` px away? */
function lands(def: AbilityDef, self: Aabb, opp: Aabb, gap: number): boolean {
  const dy = Math.abs(self.y + self.h / 2 - (opp.y + opp.h / 2));
  return gap < (def.w ?? 0) && dy < ((def.h ?? 0) + opp.h) / 2;
}

/**
 * Wall reach: `held`, what the wall hold made of the walk `cmd` of a melee `hero` beside a foe pinned at a side wall of `pf`, corrected.
 * The base press test compares top-left corners, so beside a foe it never passes for a strike lower than the foe is wide: the hero
 * then only walks into the foe and the wall. So the reach here is the strike's real box. In reach with a strike `ready` it strikes; in
 * reach and cooling it holds, but never backs out of reach or presses into a wall; out of reach it walks on in (`cmd`).
 */
export function reachHold(hero: string | undefined, self: Aabb, opp: Aabb, cmd: Command, held: Command, pf: Aabb, ready: (slot: number) => boolean): Command {
  const left = opp.x - pf.x <= ARCADE_AI_WALL_NEAR_PX && self.x >= opp.x + opp.w;
  const right = !left && pf.x + pf.w - (opp.x + opp.w) <= ARCADE_AI_WALL_NEAR_PX && opp.x >= self.x + self.w;
  const defs = firstTwo(hero);
  if ((!left && !right) || !defs.some((d) => d.kind === 'melee')) return held;
  const gap = left ? self.x - (opp.x + opp.w) : opp.x - (self.x + self.w);
  const reaches = (g: number): boolean => defs.some((d) => d.kind === 'melee' && lands(d, self, opp, g));
  if (!reaches(gap)) return cmd;
  const slot = defs.findIndex((d, k) => d.kind === 'melee' && ready(k) && lands(d, self, opp, gap));
  const toward = left ? Cmd.left : Cmd.right;
  if (slot >= 0 && (held & (Cmd.primary | Cmd.secondary)) === 0) return (held & ~(SIDEWAYS | UPRIGHT)) | toward | (slot === 0 ? Cmd.primary : Cmd.secondary);
  let out = (held & (left ? Cmd.right : Cmd.left)) !== 0 && !reaches(gap + BACK_OFF_PX) ? held & ~SIDEWAYS : held;
  for (const bit of WAYS) if (wallRoom(self, bit, pf) <= 0) out &= ~bit;
  return out;
}

/**
 * The step that opens a gap between the overlapped `self` and `opp` for a Snag throw: sideways away from the foe (`asked`, the old rule)
 * when the wall leaves room to get clear of it, else the shortest other way out that fits, else `asked`.
 */
export function snagApart(self: Aabb, opp: Aabb, asked: Command, pf: Aabb): Command {
  const need = (bit: Command): number =>
    bit === Cmd.left ? self.x + self.w - opp.x : bit === Cmd.right ? opp.x + opp.w - self.x : bit === Cmd.up ? self.y + self.h - opp.y : opp.y + opp.h - self.y;
  const ways = WAYS.filter((bit) => wallRoom(self, bit, pf) >= need(bit));
  if (ways.length === 0 || ways.includes(asked)) return asked;
  return ways.reduce((best, bit) => (need(bit) < need(best) ? bit : best));
}

/** Is there room for `self` between `rock` and the wall of `pf` on the side `bit`, with `spare` px on top? */
export function rockSideFits(self: Aabb, rock: Aabb, bit: Command, pf: Aabb, spare: number): boolean {
  return wallRoom(rock, bit, pf) >= ((bit & SIDEWAYS) !== 0 ? self.w : self.h) + spare;
}
