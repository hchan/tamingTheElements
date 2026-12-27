import { arcadePlayfield, CHARGE_AI_MIN_DIST, hazardWarnTicks, RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, FighterView, ObservationView, RockView } from '../agent';
import { footsieStep } from './arcade-footsies';
import { AI_EASY, AI_HARD, AI_NORMAL, ARCADE_AI_EASY_TRAP_BLIND, ARCADE_AI_KNOBS, RUSHDOWN, centreDist, hazardExit, hazardKeepOut, toward, trapDashable, trapNudge, trapOnStep, wallHold, zoneStep, type ArcadeAiLevel } from './arcade-ai';
import { reachHold, rockSideFits } from './arcade-stand-still';
import { chimeEscape } from './arcade-chime';
import { Mem, type Memory } from './arcade-memory';
import { ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS, HARD_MOVE_FOOTSIES, HARD_MOVE_WALL_HOLD_STEP } from './arcade-ai-knobs';
import { ARCADE_AI_RUN_FAR_PX, ARCADE_AI_RUN_NEAR_PX, ARCADE_AI_RUN_STILL_TICKS, ARCADE_AI_SLIDE_TICKS, ARCADE_AI_STALE_TICKS, ARCADE_AI_WALL_PROBE, ATTACK, MOVE, boxesOverlap, hitsRock, rockOnLine, runCornered, stepOf, sweptHits } from './arcade-steer';

/** Movement rules (zone, footsies, wall hold, run, hazard, rock slide, trap avoidance) of the Arcade scripted AI (split from arcade.ts, no logic change). */

/** Within every 256 ticks, the tick from which a tag team's AI fires along a rock-cut line (WP-arcade-2v2-tune). */
const SHOOT_FROM = 64;

/**
 * Zoning (SIM_VERSION 44; Normal and Hard; ideas/brainstorm/ranged-heroes-fight-at-melee-range): the last word on a ranged
 * Zoner's or Turtle's walk (Rushdown, and any hero in a stale fight, still closes in). In the fight and free, a command that
 * is not a dash, guard, super, charge or trap press loses its step towards the foe along the dominant axis inside the zoning
 * band (`zoneStep`), so a ranged hero fires from range and stays out of arm's reach, whatever rule (a rock slide, a combo
 * step, a dodge) asked for the step. Shots keep their line: the shot auto-faces the foe. Off while the hero has a living partner to tag in
 * (`partnerPm >= 0`, SIM_VERSION 48): two ranged heroes a side kept each other out of range and 2v2 rounds ran to the timer.
 */
export function zone(level: ArcadeAiLevel, mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || level < AI_NORMAL || a.chargeIn !== -1 || a.partnerPm >= 0) return cmd;
  if (a.phase !== RoundPhase.fight || a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  if (view.tick - mem[Mem.hpChangeAt] >= ARCADE_AI_STALE_TICKS || (cmd & (Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.run)) !== 0) return cmd;
  return zoneStep(self, opp, cmd, arcadePlayfield(), a.oppStun !== 0 || a.oppRooted !== 0);
}

/**
 * Footsies (SIM_VERSION 107, Hard only; `footsieStep` in arcade-footsies.ts): committed steps, a whiff punish and a ranged close-in.
 * Same gates as `zone` (fight, free, not stale); no draw and no memory.
 */
export function footsies(level: ArcadeAiLevel, mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command, hardMoveOff = 0): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || level < AI_HARD || (hardMoveOff & HARD_MOVE_FOOTSIES) !== 0 || a.phase !== RoundPhase.fight) return cmd;
  if (a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  if (view.tick - mem[Mem.hpChangeAt] >= ARCADE_AI_STALE_TICKS) return cmd;
  const ranged = a.chargeIn === -1;
  if (ranged && a.partnerPm >= 0) return cmd;
  const punishable = (opp.flags & EntityFlag.frozen) !== 0 && a.oppStun === 0 && a.oppRooted === 0 && a.combo === 0 && a.oppCombo === 0;
  return footsieStep(self, opp, cmd, { tick: view.tick, prevCmd: a.prevCmd, ranged, punishable });
}

/**
 * Wall hold (SIM_VERSION 85, Hard only): the last word on the walk of a free Hard hero whose foe is pinned at a side wall
 * (`wallHold`): it keeps a gap, steps out of any overlap even while the foe is stunned or rooted, and stops walking in. Off in the
 * intro, while stunned, frozen or in a super, after ARCADE_AI_STALE_TICKS without damage (the stalemate escape), and for a dash,
 * guard, super, charge or trap command. No draw and no memory, so the other rules draw as before; Normal and Easy are untouched.
 */
export function wallHoldStep(level: ArcadeAiLevel, mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command, hardMoveOff = 0, wallReach = false): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || level < AI_HARD || (hardMoveOff & HARD_MOVE_WALL_HOLD_STEP) !== 0 || a.phase !== RoundPhase.fight) return cmd;
  if (a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  // SIM_VERSION 152: a melee hold outlives the 8 s staleness gate (an idle pinned foe never changes hp) but still ends after ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS
  // (an unbounded hold re-created the nykra vs vortigal clinch stalemate); ranged keeps the 8 s escape.
  const staleAfter = a.chargeIn !== -1 ? ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS : ARCADE_AI_STALE_TICKS;
  if (view.tick - mem[Mem.hpChangeAt] >= staleAfter || (cmd & (Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap)) !== 0) return cmd;
  const held = wallHold(self, opp, cmd, arcadePlayfield(), a.chargeIn === -1, a.wallExtra ?? 0);
  // Dark (ARCADE_AI_WALL_REACH_ON); overlapped boxes still step apart, and a ranged hero reaches from anywhere. The Snag slot has its own rules.
  if (!wallReach || a.chargeIn === -1 || boxesOverlap(self, opp)) return held;
  return reachHold(a.selfHero, self, opp, cmd, held, arcadePlayfield(), (k) => k !== a.snagSlot && (view.cooldowns[k] ?? 1) === 0);
}

/**
 * Run Away / Run Towards (SIM_VERSION 89, FUN-DESIGN 2.29; Normal and Hard, never Easy; no draw, so no other rule's draw moves). Not
 * running: a free hero with Run ready presses it (a ranged hero when the foe is within ARCADE_AI_RUN_NEAR_PX and it is not cornered, never
 * Rushdown and never in a stale fight; a melee hero from CHARGE_AI_MIN_DIST while its Charge is on cooldown), never onto a stunned foe or
 * on a command that is a dash, guard, super, charge, trap, tag or weather press. The press carries no direction (a rising direction on
 * the same tick would win over the run). Running: no direction bits (they would break it), attacks go on; a ranged run ends with
 * one direction press (the base AI's own, else one towards the foe) when the foe is past ARCADE_AI_RUN_FAR_PX, the hero is cornered or has not
 * moved for ARCADE_AI_RUN_STILL_TICKS free ticks, and any run ends so when the foe is stunned (the combo rules take over).
 * Stunned, only where `a.runBreak` (flag experimentalRunStunBreak): after two or more hits it presses Run alone to break
 * out, when Run is ready and not held, it has no root and no enemy Super runs.
 */
export function runStep(level: ArcadeAiLevel, mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  const m = mem;
  if (self === undefined || opp === undefined || a.runIn === undefined) return cmd;
  const running = a.running === true;
  const free = a.selfStun === 0 && !a.superActive && (self.flags & EntityFlag.frozen) === 0 && a.selfRooted === 0;
  if (running && free && a.freeze === 0) m[Mem.runStill] = self.x === m[Mem.runX] && self.y === m[Mem.runY] ? m[Mem.runStill] + 1 : 0;
  else if (!running) m[Mem.runStill] = 0;
  m[Mem.runX] = self.x;
  m[Mem.runY] = self.y;
  if (level < AI_NORMAL) return cmd;
  if (a.runBreak === true && a.selfStun !== 0 && a.oppCombo >= 2 && a.runIn === 0 && (a.prevCmd & Cmd.run) === 0 &&
    a.selfRooted === 0 && !a.oppSuperActive && a.phase === RoundPhase.fight) return Cmd.run;
  const busy = (cmd & (Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.swap1 | Cmd.swap2 | Cmd.weather)) !== 0;
  const dist = centreDist(self, opp);
  const away = a.runAway === true;
  if (running) {
    if (busy) return cmd;
    const stop = a.oppStun !== 0 || (away && (dist > ARCADE_AI_RUN_FAR_PX || m[Mem.runStill] >= ARCADE_AI_RUN_STILL_TICKS || runCornered(self, opp, arcadePlayfield())));
    if (!stop) return cmd & ~MOVE;
    m[Mem.runStill] = 0;
    return (cmd & MOVE) !== 0 ? cmd : cmd | (toward(self, opp) || Cmd.left);
  }
  if (busy || a.runIn !== 0 || (a.prevCmd & Cmd.run) !== 0 || a.phase !== RoundPhase.fight || !free || a.oppStun !== 0) return cmd;
  if (view.tick - m[Mem.hpChangeAt] >= ARCADE_AI_STALE_TICKS) return cmd;
  const want = away
    ? dist <= ARCADE_AI_RUN_NEAR_PX && m[Mem.style] !== RUSHDOWN && !runCornered(self, opp, arcadePlayfield())
    : a.chargeIn > 0 && dist >= CHARGE_AI_MIN_DIST;
  return want ? (cmd & ~MOVE) | Cmd.run : cmd;
}

/**
 * Hazard dodge (stage hazards, systems/arcade/hazard.ts): while a hazard warns (`strikeIn > 0`) and at least the level's
 * reaction (ARCADE_AI_KNOBS[0], counted in game ticks from the warning's start) has passed, a free, unrooted fighter in
 * the fight replaces its movement with the shortest way out of the warned box (`hazardExit`; attacks ride along, the
 * aim auto-faces the foe), or, outside it, drops a step into it (`hazardKeepOut`). A guard, dash, super, charge or trap
 * command is left alone, and Easy acts only in the first half of every 256 ticks (ARCADE_AI_EASY_TRAP_BLIND). The tide's
 * box is the whole field, so it changes nothing there. No draw and no memory, so the other rules draw as before.
 */
export function hazard(level: ArcadeAiLevel, mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const hz = a.hazard;
  if (self === undefined || hz === undefined || hz.strikeIn === 0 || a.phase !== RoundPhase.fight) return cmd;
  if (a.selfStun !== 0 || a.superActive || a.selfRooted !== 0 || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  if ((cmd & (Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.run)) !== 0) return cmd;
  if (level === AI_EASY && (view.tick & 255) >= ARCADE_AI_EASY_TRAP_BLIND) return cmd;
  if (hazardWarnTicks(hz.kind) - hz.strikeIn < ARCADE_AI_KNOBS[level][0]) return cmd;
  const exit = hazardExit(self, hz, arcadePlayfield());
  return (cmd & ~MOVE) | (exit !== 0 ? exit : hazardKeepOut(self, hz, cmd & MOVE));
}

/**
 * Rock avoidance (FUN-DESIGN 2.15; `a.rocks` is empty for an earth fighter, which walks over them). A move whose next
 * step would enter a rock, or an attack along a line a rock cuts (the shot would be wasted), starts a slide: the
 * movement along the other axis towards the nearer free side of the rock (up or left on a tie), kept together with
 * the move along the blocked axis and held ARCADE_AI_SLIDE_TICKS ticks (so the base AI's alignment cannot pull it
 * straight back), ending early when the step is not free. A fighter already inside a rock walks out as it is. Guard
 * and super commands are left alone; a dash that would run into a rock loses its dash bit and is slid as a walk.
 * Every level tests a step as the box swept over the whole look-ahead (a real step of 1-3 px can touch a rock corner
 * the 8 px end box clears, which wedged fighters), and a wall only needs ARCADE_AI_WALL_PROBE px of room (walls slide).
 * With `rockRoom` (dark, ARCADE_AI_ROCK_ROOM_ON) a side the hero is too big for is no way round; with none left it stops walking
 * into the rock and shoots on, since a foe that steps out from behind it is hit.
 */
export function slide(mem: Memory, tick: number, self: FighterView, opp: FighterView, rocks: readonly RockView[], cmd: Command, tagTeam: boolean, rockRoom = false): Command {
  if ((cmd & (Cmd.guard | Cmd.super)) !== 0 || rocks.some((r) => hitsRock(r, self.x, self.y, self.w, self.h))) return cmd;
  const [sx, sy] = stepOf(cmd & MOVE);
  if ((cmd & Cmd.dash) !== 0) {
    // A dash into a rock is reverted every tick: walk it round the rock instead.
    if (!rocks.some((r) => sweptHits(r, self.x, self.y, self.w, self.h, sx, sy))) return cmd;
    cmd &= ~Cmd.dash;
  }
  const m = mem;
  const pf = arcadePlayfield();
  const free = (bits: Command): boolean => {
    const [dx, dy] = stepOf(bits);
    const x = self.x + Math.sign(dx) * ARCADE_AI_WALL_PROBE;
    const y = self.y + Math.sign(dy) * ARCADE_AI_WALL_PROBE;
    return x >= pf.x && y >= pf.y && x + self.w <= pf.x + pf.w && y + self.h <= pf.y + pf.h && !rocks.some((r) => sweptHits(r, self.x, self.y, self.w, self.h, dx, dy));
  };
  // A tag team (a living partner) shoots on from SHOOT_FROM of every 256 ticks even along a line a rock cuts: two sides
  // that both refuse a wasted shot and slide about can otherwise never trade a hit (2v2 stalemates).
  const shoots = tagTeam && (tick & 255) >= SHOOT_FROM;
  const wasted = (cmd & ATTACK) !== 0 && !shoots ? rockOnLine(self, opp, rocks) : undefined;
  const out = (bits: Command): Command => (cmd & ~(MOVE | (wasted !== undefined ? ATTACK : 0))) | bits;
  if (m[Mem.slideBits] !== 0 && tick < m[Mem.slideUntil] && free(m[Mem.slideBits])) return out(m[Mem.slideBits]);
  m[Mem.slideBits] = 0;
  const blocker = sx === 0 && sy === 0 ? undefined : rocks.find((r) => sweptHits(r, self.x, self.y, self.w, self.h, sx, sy));
  const rock = blocker ?? wasted;
  if (rock === undefined) return cmd;
  // The axis of the move (the opponent's side when standing still) and the other axis to slide along.
  const dxo = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const horizontal = sx !== 0 || (sy === 0 && Math.abs(dxo) >= Math.abs(opp.y - self.y));
  const keep = horizontal ? (sx !== 0 ? cmd & (Cmd.left | Cmd.right) : dxo > 0 ? Cmd.right : Cmd.left) : cmd & (Cmd.up | Cmd.down);
  const [lo, hi] = horizontal ? [Cmd.up, Cmd.down] : [Cmd.left, Cmd.right];
  const toLo = horizontal ? self.y + self.h - rock.y : self.x + self.w - rock.x;
  const toHi = horizontal ? rock.y + rock.h - self.y : rock.x + rock.w - self.x;
  const [first, second] = toLo <= toHi ? [lo, hi] : [hi, lo];
  const fits = (side: Command): boolean => !rockRoom || rockSideFits(self, rock, side, pf, ARCADE_AI_WALL_PROBE);
  if (!fits(first) && !fits(second)) return blocker === undefined ? cmd : cmd & ~keep;
  for (const bits of [keep | first, first, keep | second, second]) {
    if (!fits(bits & ~keep) || !free(bits)) continue;
    m[Mem.slideBits] = bits;
    m[Mem.slideUntil] = tick + ARCADE_AI_SLIDE_TICKS;
    return out(bits);
  }
  return cmd;
}

/**
 * Trap avoidance (WP 39c): a move whose next step enters a foe trap's trigger square becomes a dash across it (Normal
 * and Hard, a Fire Bomb or Spike that arms after the dash, the dash ready) or a lateral nudge round it (`trapNudge`).
 * Guard, dash, super and charge commands are left alone, Easy walks on in the second half of every 256 ticks, and
 * everyone walks on in a stale fight (ARCADE_AI_STALE_TICKS without an HP change).
 */
export function avoidTraps(level: ArcadeAiLevel, mem: Memory, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  if (self === undefined || a.traps.length === 0 || (cmd & (Cmd.guard | Cmd.dash | Cmd.super | Cmd.charge)) !== 0) return cmd;
  if (level === AI_EASY && (view.tick & 255) >= ARCADE_AI_EASY_TRAP_BLIND) return cmd;
  // A stale fight walks on through foe traps: two sides stepping round traps can otherwise never trade a hit.
  if (view.tick - mem[Mem.hpChangeAt] >= ARCADE_AI_STALE_TICKS) return cmd;
  const esc = chimeEscape(level, self, a.traps, arcadePlayfield());
  if (esc !== undefined) return esc;
  const t = trapOnStep(self, a.traps, cmd);
  if (t === undefined) return cmd;
  if (a.dashIn === 0 && a.selfStun === 0 && trapDashable(level, t)) return Cmd.dash | (cmd & MOVE);
  return (cmd & ~MOVE) | trapNudge(self, a.traps, t, cmd, arcadePlayfield());
}
