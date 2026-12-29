import {
  RUN_AWAY_SPEED_PM, RUN_BOOST_COOLDOWN_TICKS, RUN_BOOST_SPEED_PM, RUN_BOOST_TICKS, RUN_CONTACT_GAP_PX, RUN_COOLDOWN_TICKS, RUN_EDGE_PX,
  RUN_TICKS, RUN_TOWARDS_SPEED_PM, RunEnd,
} from '../../../data/arcade';
import { flagBit } from '../../../flags';
import { dir8FromSigns } from '../../../math/dir8';
import { inFight, isArcade, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ArcadeE, ArcadeT, EntityFlag, World as W, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { ccHeld } from './cc-state';
import { RANGED } from './meter';
import { planRun, rockRoom, type RunStep } from './run-route';
import { isRooted } from './snag';
import { dashRecoveryTicks, inSuper, isStunned } from './stun';

/**
 * Run Away / Run Towards (FUN-DESIGN 2.29), the leaf half: reads and ends a run, and picks its direction. It never imports
 * `../movement` (movement imports this). A ranged hero (`RANGED`, the boss and the dummy included) runs away, a melee hero towards.
 */

const BOOST_BIT = flagBit('experimentalRunBoost');
const BREAK_BIT = flagBit('experimentalRunStunBreak');

/** The boosted Run is on (flag experimentalRunBoost). */
export const runBoostOn = (s: SimState): boolean => ((s.world[W.flags] ?? 0) & BOOST_BIT) !== 0;
/** Run breaks a stun (flag experimentalRunStunBreak; see run.ts). */
export const runBreakOn = (s: SimState): boolean => ((s.world[W.flags] ?? 0) & BREAK_BIT) !== 0;
/** How long a run lasts. */
export const runTicks = (s: SimState): number => (runBoostOn(s) ? RUN_BOOST_TICKS : RUN_TICKS);
/** The cooldown counted from a run's end. */
export const runCooldownTicks = (s: SimState): number => (runBoostOn(s) ? RUN_BOOST_COOLDOWN_TICKS : RUN_COOLDOWN_TICKS);
/** `id`'s running speed per mille of its walk speed. */
export const runSpeedPm = (s: SimState, id: number): number =>
  runBoostOn(s) ? RUN_BOOST_SPEED_PM : runsAway(s, id) ? RUN_AWAY_SPEED_PM : RUN_TOWARDS_SPEED_PM;

/**
 * Flag experimentalRunStunBreak: a Super's stun cannot be broken, so call this after a Super hit on `victim`: its Run is
 * not ready before the stun it now has ends. No new state, only a later `runReadyAt`.
 */
export function holdRunThroughStun(s: SimState, victim: number): void {
  if (!runBreakOn(s)) return;
  const e = victim * ARCADE_E;
  const until = s.arcade[e + ArcadeE.stunUntil] ?? 0;
  if (until > now(s) && until > (s.arcade[e + ArcadeE.runReadyAt] ?? 0)) s.arcade[e + ArcadeE.runReadyAt] = until;
}

/** True while `id` is in a run (`runUntil` is the game tick it ends, 0 = none). Never true in Classic. */
export function isRunning(s: SimState, id: number): boolean {
  return isArcade(s) && (s.arcade[id * ARCADE_E + ArcadeE.runUntil] ?? 0) !== 0;
}

/** True when `id`'s run is a Run Away (a ranged hero), false for a Run Towards. */
export function runsAway(s: SimState, id: number): boolean {
  return RANGED[s.defId[id] ?? 0] === 1;
}

/**
 * Ends `id`'s run now (idempotent: nothing happens when it is not running): its cooldown counts from now, and
 * `runEnded {reason}` (a RunEnd) is emitted.
 */
export function endRun(s: SimState, sink: EventSink, id: number, reason: number): void {
  if (!isRunning(s, id)) return;
  const e = id * ARCADE_E;
  s.arcade[e + ArcadeE.runUntil] = 0;
  s.arcade[e + ArcadeE.runReadyAt] = now(s) + runCooldownTicks(s);
  sink.emit(id, SimEventKind.runEnded, { reason });
}

/** The run's end rows that stop it for good (as opposed to the soft pauses): see FUN-DESIGN 2.29. */
function interrupted(s: SimState, id: number): boolean {
  const e = id * ARCADE_E;
  const g = now(s);
  const dash = s.arcade[e + ArcadeE.dashUntil] ?? 0;
  return !inFight(s) || ((s.flags[id] ?? 0) & (EntityFlag.alive | EntityFlag.dead)) !== EntityFlag.alive ||
    isStunned(s, id) || ccHeld(s, id) || inSuper(s, id) || (dash > 0 && g < dash + dashRecoveryTicks(s, id)) ||
    (s.arcade[e + ArcadeE.chargeUntil] ?? 0) > g || isRooted(s, id);
}

/**
 * The per-tick end check of `id`'s run, called by movement before it steps: an interrupt (stun, daze, own super, dash,
 * charge, root, a phase that is not the fight, a KO) ends it as `interrupted`; a direction press since the start
 * (`ArcadeT.dirRise`) as `broken`; the end tick as `expired`.
 */
export function runTick(s: SimState, sink: EventSink, id: number): void {
  if (!isRunning(s, id)) return;
  if (interrupted(s, id)) endRun(s, sink, id, RunEnd.interrupted);
  else if ((s.arcade[ARCADE_TEAM_BASE + (s.team[id] ?? 0) * ARCADE_T + ArcadeT.dirRise] ?? 0) !== 0) endRun(s, sink, id, RunEnd.broken);
  else if (now(s) >= (s.arcade[id * ARCADE_E + ArcadeE.runUntil] ?? 0)) endRun(s, sink, id, RunEnd.expired);
}

/** How near the edge (px) a planned Run Away goes: under RUN_EDGE_PX, so it has arrived there. */
const EDGE_STOP = RUN_EDGE_PX - 1;

/** Room (px) from `id` to the arena edge along x (`sign` -1 left, 1 right) or y (up -1, down 1). */
function room(world: SimWorld, id: number, horizontal: boolean, sign: number): number {
  const s = world.state;
  const a = world.arena;
  if (horizontal) return sign < 0 ? (s.x[id] ?? 0) - a.x : a.x + a.w - (s.x[id] ?? 0) - (s.w[id] ?? 0);
  return sign < 0 ? (s.y[id] ?? 0) - a.y : a.y + a.h - (s.y[id] ?? 0) - (s.h[id] ?? 0);
}

/** The step of the last `runStep` call, overwritten by the next (no allocation per tick); never read across ticks. */
const STEP: RunStep = { dir: -1, routed: false, x0: 0, y0: 0, x: 0, y: 0 };
/** The directions of `perpendicular` in tie order: along x, sign, dir8. */
const ESCAPES = [[false, -1, 2], [false, 1, 6], [true, -1, 4], [true, 1, 0]] as const;

const sgn = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

/**
 * Perpendicular escape of an Away run at the wall: the axis direction not towards the foe with the most room, to the edge
 * or a rock (ties: up, down, left, right).
 */
function perpendicular(world: SimWorld, id: number, dx: number, dy: number): void {
  const s = world.state;
  let best = -1;
  let bestRoom = RUN_EDGE_PX - 1;
  for (const [horizontal, sign, dir] of ESCAPES) {
    if (sgn(horizontal ? dx : dy) === sign) continue; // towards the foe
    const edge = room(world, id, horizontal, sign);
    const r = rockRoom(s, id, horizontal ? sign : 0, horizontal ? 0 : sign, edge);
    if (r <= bestRoom) continue;
    best = dir;
    bestRoom = r;
    // Short of the edge: a rock ends it, so the run stops right at the rock.
    STEP.routed = r < edge;
    STEP.x0 = s.x[id] ?? 0;
    STEP.y0 = s.y[id] ?? 0;
    STEP.x = STEP.x0 + (horizontal ? sign * r : 0);
    STEP.y = STEP.y0 + (horizontal ? 0 : sign * r);
  }
  STEP.dir = best;
}

/**
 * The step `id` runs this tick (`dir` -1 to stand). The signs follow `dirToward` (a diagonal unless one axis offset is
 * twice the other). Towards: an axis whose gap to `foe` is at most RUN_CONTACT_GAP_PX is zeroed, so the hero holds at contact.
 * Away: the signs are negated; an axis with under RUN_EDGE_PX of room is zeroed (a wall slide), and when both are, a
 * perpendicular escape is tried, else -1 (cornered). Exactly coincident centres go to the x side with more room (team 0 left, team 1 right on a tie).
 *
 * With a rock of an earth stage near the way, the step is the shortest way round to where that rule is heading
 * (run-route.ts): contact with the foe, or the edge (both edges for a diagonal) it runs away to. The result is overwritten by the next call.
 */
export function runStep(world: SimWorld, id: number, foe: number): Readonly<RunStep> {
  const s = world.state;
  const a = world.arena;
  const w1 = s.w[id] ?? 0;
  const w2 = s.w[foe] ?? 0;
  const h1 = s.h[id] ?? 0;
  const h2 = s.h[foe] ?? 0;
  const fx = s.x[foe] ?? 0;
  const fy = s.y[foe] ?? 0;
  const dx = fx + w2 / 2 - (s.x[id] ?? 0) - w1 / 2;
  const dy = fy + h2 / 2 - (s.y[id] ?? 0) - h1 / 2;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  let sx = ax * 2 <= ay ? 0 : sgn(dx); // dirToward's 2:1 rule
  let sy = ay * 2 <= ax ? 0 : sgn(dy);
  STEP.routed = false;
  if (!runsAway(s, id)) {
    if (ax - (w1 + w2) / 2 <= RUN_CONTACT_GAP_PX) sx = 0;
    if (ay - (h1 + h2) / 2 <= RUN_CONTACT_GAP_PX) sy = 0;
    const g = RUN_CONTACT_GAP_PX;
    if (!planRun(world, id, fx - w1 - g, fy - h1 - g, fx + w2 + g, fy + h2 + g, STEP)) STEP.dir = dir8FromSigns(sx, sy);
    return STEP;
  }
  sx = -sx;
  sy = -sy;
  if (ax === 0 && ay === 0) {
    const left = room(world, id, true, -1);
    const right = room(world, id, true, 1);
    sx = left === right ? ((s.team[id] ?? 0) === 0 ? -1 : 1) : left > right ? -1 : 1;
  }
  const edgeX = sx === 0 || room(world, id, true, sx) < RUN_EDGE_PX;
  const edgeY = sy === 0 || room(world, id, false, sy) < RUN_EDGE_PX;
  if (edgeX && edgeY) {
    perpendicular(world, id, dx, dy);
    return STEP;
  }
  // Where the run is heading: within EDGE_STOP px of the edge on each axis it moves along, anywhere on the other.
  const x1 = a.x + a.w - w1;
  const y1 = a.y + a.h - h1;
  const planned = planRun(
    world, id, sx > 0 ? x1 - EDGE_STOP : a.x, sy > 0 ? y1 - EDGE_STOP : a.y, sx < 0 ? a.x + EDGE_STOP : x1, sy < 0 ? a.y + EDGE_STOP : y1, STEP,
  );
  if (!planned) STEP.dir = dir8FromSigns(edgeX ? 0 : sx, edgeY ? 0 : sy);
  return STEP;
}

/** The dir8 of `runStep`, or -1 to stand. */
export function runDirection(world: SimWorld, id: number, foe: number): number {
  return runStep(world, id, foe).dir;
}
