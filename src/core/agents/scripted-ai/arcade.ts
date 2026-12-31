import {
  arcadePlayfield, CHARGE_AI_MIN_DIST, METER_MAX, SUPER_COST, TRAP_TEAM_MAX,
  RoundPhase, TrapKind, WEATHER_CHARGE_FULL,
} from '../../data/arcade';
import { ARCADE_AI_STREAM_NAMES } from '../../rng/streams';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import {
  stateRecord, type AgentState, type ArcadeView, type FighterView, type ObservationView, type RockView,
} from '../agent';
import { aiWantsApocalypse } from './arcade-ai-knobs';
import { ARCADE_AI_ASSIST_ON, assistCall } from './arcade-assist-call';
import { minionStrike } from './arcade-minion-strike';
import { gnarlKiteDir } from './arcade-gnarl';
import { flutterPlantWanted } from './arcade-flutter';
import { lavaPlantWanted } from './arcade-lava';
import { mawPlantWanted } from './arcade-maw';
import { slimePlantWanted } from './arcade-slime';
import { leechPlantWanted } from './arcade-leech';
import { shellPlantWanted } from './arcade-shell';
import { chimePlantWanted } from './arcade-chime';
import { tusksPlantWanted } from './arcade-tusks';
import { urchinPlantWanted } from './arcade-urchin';
import { devilPlantWanted } from './arcade-devil';
import { minionHpAtFloor, minionPlantWanted } from './arcade-minion';
import { benchHeal, elemental, cleanse, kitUse } from './arcade-kit';
import { FRESH, Mem, type Memory } from './arcade-memory';
import { buffDetour, snagApart, standStillFixes, withBuffWalk, type StandStillFixes } from './arcade-stand-still';
import { clinchStrike, closeForShot, dropMisses, lineStep, sharperFixes, type SharperFixes } from './arcade-sharper';
import { firstMove } from './arcade-first-move';
import { gemWalk } from './arcade-gems';
import { counterSwap } from './arcade-counter-swap';
import { ARCADE_AI_HYPER_CHAIN_ON, hyperChain } from './arcade-hyper-chain';
import { roll } from './arcade-roll';
import { superJump } from './arcade-super-jump';
import { avoidTraps, footsies, hazard, runStep, slide, wallHoldStep, zone } from './arcade-movement';
import {
  alignStep, ARCADE_AI_STALE_TICKS, ARCADE_AI_STALE2_TICKS, ARCADE_AI_STALE3_TICKS, ATTACK, avoidChord, boxesOverlap, diagonalLine, MOVE, pressStep,
  slotReady, snagLane, superFacing,
} from './arcade-steer';
import { AgentRng } from '../agent-rng';
import { easedFatigueScale, knobsFor } from './arcade-ai-ease';
import {
  AI_EASY, AI_NORMAL, ARCADE_AI_DODGE_AT, ARCADE_AI_FAR_PX, ARCADE_AI_FATIGUE_REFLEX_MAX, ARCADE_AI_FATIGUE_RESET_TICKS, ARCADE_AI_FATIGUE_WINDOW, ARCADE_AI_GUARD_AT,
  ARCADE_AI_LOOKAHEAD, ARCADE_AI_PRESS_GUST_TICKS, ARCADE_AI_PRESS_PUDDLE_TICKS, ARCADE_AI_PRESS_RANGED_PX,
  ARCADE_AI_BENCH_HEAL_ON, ARCADE_AI_HARD_MOVE_OFF, HARD_MOVE_BACK_OFF, HARD_MOVE_STEP_APART, ARCADE_AI_HARD_NO_SIDESTEP_ON, ARCADE_AI_HARD_NO_STILL_DODGE_ON, ARCADE_AI_TRANSLUCENT_BLIND_ON, ARCADE_AI_STYLES, ARCADE_AI_TRAP_RATE, DODGE, AI_HARD, NO_PLAN, PARRY, RUSHDOWN, TRAP_NONE, TRAP_ROOT, TURTLE,
  centreDist, ARCADE_AI_EASY_OPENING_MASK, ARCADE_AI_EASY_READY_DELAY, easyOpening, easyPaceReady, ccAvoidImmune, ccEscape, chargeSensible, foeInOwnPuddle, guardReflex, sidestepBit, soonestShot, spacingBit, stepApart, tagChoice, toward, 
  trapReason, trapSpotFree, trapToDouse, weatherSensible, type ArcadeAiLevel, type KitKind, type Style,
} from './arcade-ai';

export {
  alignStep, ARCADE_AI_PRESS_MIN_PX, ARCADE_AI_ROCK_STEP, ARCADE_AI_RUN_FAR_PX, ARCADE_AI_RUN_NEAR_PX, ARCADE_AI_RUN_STILL_TICKS, ARCADE_AI_SLIDE_TICKS,
  ARCADE_AI_STALE_TICKS, ARCADE_AI_STALE2_TICKS, ARCADE_AI_STALE3_TICKS, ARCADE_AI_WALL_PROBE, avoidChord, diagonalLine, pressStep, rockOnLine,
  runCornered, slotReady, snagLane, superFacing,
} from './arcade-steer';

/**
 * Arcade layer of the scripted AI (FUN-DESIGN 2.11, WP-arcade-ai-basic and WP-arcade-ai-personalities). It only edits
 * the command the Classic AI chose, and only when the view carries `arcade`, so Classic decisions are untouched; its
 * randomness is its own `AgentRng` stream (ARCADE_AI_STREAM_NAMES), drawn only in Arcade.
 *
 * - Combo: the base AI already fires whenever a ready shot lines up, which keeps hitting a stunned (still) opponent; Normal and Hard also line up (alignStep), close in or Charge when a slot is ready.
 *   While the opponent is stunned the layer steps in along the line it shares with it (`pressStep`), so the next shot
 *   flies a shorter way and can land inside the stun; it holds the attack buttons once its own combo reaches the
 *   level's combo cap.
 * - Super: on a confirm (the opponent is stunned) with a full bar (SUPER_COST), after a reaction delay counted from the
 *   first tick it saw that stun, it faces the opponent and presses `Cmd.super`, if its race's super (band, box,
 *   rings or wall) would reach the opponent (never on Easy).
 * - 8-way aim (WP-arcade-8way-aim): a shot the base AI chose keeps its 4-way facing (a second movement axis is dropped,
 *   as Classic's x-wins facing would), and when no shot lines up on an axis but the opponent sits on a diagonal
 *   (`diagonalLine`), a ready projectile slot fires along that diagonal.
 * - Chords (WP-arcade-buffer): primary and secondary pressed within SUPER_CHORD_TICKS start a super, so the layer drops a
 *   press that would complete one by accident (`avoidChord`); its own super is always `Cmd.super`.
 * - Defence: the soonest hit among `ArcadeView.shots` (`impactIn`, the projectiles a player sees) is a threat. Once per
 *   threat it draws a reaction delay and a plan from its personality's rates scaled by the level (`arcade-ai.ts`):
 *   parry (press guard when the hit is 2 plus a drawn spread game ticks away; past PARRY_TICKS the press whiffs and the
 *   held guard blocks), dodge (a dash towards the opponent 7 ticks before the hit, through the shot on its invulnerable
 *   ticks; a guard press instead while the dash is not ready), guard (hold from 20 ticks away) or nothing.
 * - Spacing: Rushdown dashes in when the opponent is farther than ARCADE_AI_FAR_PX, at the level's rate per tick; Zoner and
 *   Turtle leave spacing to the base AI's kiting, and play Rushdown after ARCADE_AI_STALE_TICKS without an HP change.
 * - Tag (WP-arcade-tag): free, with no threat and the tag ready, it tags (`Cmd.swap1`) when its HP is below
 *   ARCADE_AI_TAG_BELOW_PM and its partner's is more than ARCADE_AI_TAG_MARGIN_PM above; no draw, no memory. 3v3
 *   (WP-arcade-3v3): the healthier of the two bench heroes, `Cmd.swap2` when it is the second one.
 * - Smarter play (WP-arcade-ai-smarter, FUN-DESIGN 2.21; helpers in arcade-ai.ts): a guard reflex when a hit is 3 ticks away
 *   (a drawn share of threats by level, never twice within 40 ticks), a dodge that dashes sideways out of a moving shot's line,
 *   spacing (ranged heroes back off inside 200 px at Hard, melee heroes close in beyond 320 px), Rushdown never charges into a guard, Hard supers on a rooted foe, calls weather and tags out earlier. Easy uses none of it.
 * - Weather: free, with its weather charged and ready and no threat, it calls its weather when its element is at a disadvantage.
 * - Elemental ability (FUN-DESIGN 2.24, Normal and Hard; `elementalSensible`): free, with the ability ready, it adds the
 *   press to whatever it does: Ember close in or on a stunned foe, Cleanse when rooted or slowed, Stoneskin against a super
 *   or at low HP, Gale from afar.
 * - Traps (WP 39c, FUN-DESIGN 2.23; helpers in arcade-ai.ts): free, with no threat, the trap ready and its team under
 *   TRAP_TEAM_MAX, it plants (auto-faced at the foe, never under 96 px from it, never on a spot another trap blocks) when
 *   the foe closes in through its personality's band (Rushdown late, Zoner early), when its back is to a side wall, at
 *   the level's rate per tick (not in a stale fight), and at Hard at once on a foe its Snag roots. It steps round a foe trap its next step would
 *   enter (a lateral nudge); Normal and Hard dash across a foe Fire Bomb or Spike that arms after the dash; Easy ignores
 *   foe traps half the time. Hard with a fire shot shoots a foe Puddle or Gust that lies between it and the foe.
 * - Hazards (stage hazards, `hazard`; helpers in arcade-ai.ts): during a hazard's warning, once the level's reaction
 *   (ARCADE_AI_KNOBS[0] game ticks into it) has passed, a free fighter in the warned box walks out the shortest way that
 *   stays in the playfield, and one outside does not step in; guard, dash, super, charge and trap commands go first.
 *   Easy reads it half the time (as foe traps). No draw and no memory.
 */

/** A plant: no movement (the aim auto-faces the foe; a held diagonal would turn it) and no attack press this tick. */
const plant = (cmd: Command): Command => (cmd & ~(MOVE | ATTACK)) | Cmd.trap;

/** A melee hero closes in on a rooted foe until its Manhattan distance (corner to corner, px) is under this (WP-snag-tune). */
const SNAG_CLOSE_PX = 100;

/** Within this Manhattan distance (px) a tag team's AI may skip an attack press (see `decide`). */
const CLOSE_PX = 160;

export class ArcadeTactics {
  /**
   * Memory (`W.tick` based): [0] the tick the current opponent stun was first seen (-1: none) and [1] the reaction
   * drawn for it; [2] the tick the current threat was first seen (-1: none), [3] its reaction, [4] its plan (PARRY,
   * DODGE, GUARD or NO_PLAN) and [5] how many game ticks before the hit it acts; [6] the personality (-1 until the
   * first Arcade tick); [7] the movement bits of a slide round a rock and [8] the `W.tick` it is held until; [9] the tick the total HP on the field last changed and [10] that total (the anti-stalemate clock); [11] the `W.tick` of the last guard reflex and [12] whether the current threat's reflex is armed; [13] the opponent's distance (`centreDist`) last tick (-1: none; the trap rule's closing test); [14] the `W.tick` until which it presses a foe its Puddle holds or its Gust shoved (WP 39f); [15] the count of own Gusts seen last tick; [16] the defence fatigue (consecutive defended threats), [17] the tick a threat was last seen, [18] the tick the fatigue last rose and [19] the own HP last tick (a drop resets the fatigue; 0 in all four is fresh).
   */
  private mem: Memory = [...FRESH];
  private readonly rng = new AgentRng(ARCADE_AI_STREAM_NAMES);

  /**
   * `level` picks the ARCADE_AI_KNOBS row; `style` is a personality (RUSHDOWN, ZONER, TURTLE), or none to draw one on
   * the first Arcade tick (Turtle when `unfavourable`: its element is at a disadvantage against the opponent's, which
   * is also the weather rule).
   */
  constructor(
    private readonly level: ArcadeAiLevel = AI_NORMAL,
    private readonly style?: Style,
    private readonly unfavourable = false,
    /** What the hero's two ability slots do (omni, heal, hop, hide); absent or `none`: left as the Classic AI chose. */
    private readonly kit: readonly [KitKind, KitKind] = ['none', 'none'],
    /** Whether the AI casts the bench heal (default `ARCADE_AI_BENCH_HEAL_ON`, on). */
    private readonly benchHealOn: boolean = ARCADE_AI_BENCH_HEAL_ON,
    /** Whether a translucent foe is unseen: no aimed attack or Snag throw at it (default `ARCADE_AI_TRANSLUCENT_BLIND_ON`, dark). */
    private readonly translucentBlind: boolean = ARCADE_AI_TRANSLUCENT_BLIND_ON,
    /** Whether a Hard dodge dashes toward the foe instead of side-stepping (default `ARCADE_AI_HARD_NO_SIDESTEP_ON`, dark). */
    private readonly noSidestep: boolean = ARCADE_AI_HARD_NO_SIDESTEP_ON,
    /** Whether a Hard dodge ignores a shot that is not yet in flight (default `ARCADE_AI_HARD_NO_STILL_DODGE_ON`, dark). */
    private readonly noStillDodge: boolean = ARCADE_AI_HARD_NO_STILL_DODGE_ON,
    /** Hard-only movement pieces switched off, a bitmask (default `ARCADE_AI_HARD_MOVE_OFF`, 0: none; idea hard-ai-spread). */
    private readonly hardMoveOff: number = ARCADE_AI_HARD_MOVE_OFF,
    /** Whether Normal and Hard call an assist (default `ARCADE_AI_ASSIST_ON`, on since SIM_VERSION 183; assist-s12-ai-rules-1223). */
    private readonly assistCallOn: boolean = ARCADE_AI_ASSIST_ON,
    /** Whether Normal and Hard chain the partner's super after their own (default `ARCADE_AI_HYPER_CHAIN_ON`, dark; ai-hyper-chain-knob-override-1224). */
    private readonly hyperChainOn: boolean = ARCADE_AI_HYPER_CHAIN_ON,
    /** The rules against standing still, wall pressing and rock pacing (default the four knobs, on since SIM_VERSION 185; idea computer-opponent-stands-still-1227). */
    private readonly fixes: StandStillFixes = standStillFixes(),
    /** Strikes in a clinch, first moves, no attack that cannot hit, onto the foe's line (default the five knobs, live since SIM_VERSION 189; idea computer-uses-every-move-1228). */
    private readonly sharper: SharperFixes = sharperFixes(),
  ) {}

  /**
   * The Arcade version of `cmd` for `view`; `cmd` itself, with no draw, when the view has no `arcade` (Classic). `shot`
   * is the attack bit of a projectile slot that can fire now (0: none), used for a diagonal shot.
   */
  apply(view: ObservationView, base: Command, shot: Command = 0): Command {
    const out = this.applyInner(view, base, shot);
    return this.translucentBlind && view.opponent !== undefined && (view.opponent.flags & EntityFlag.translucent) !== 0 ? out & ~ATTACK : out;
  }

  private applyInner(view: ObservationView, given: Command, shot: Command): Command {
    const a = view.arcade;
    if (a === undefined) return given;
    // A press that cannot hit is dropped before the buff walk looks for one; with no step to add, the command stays as given.
    const live = dropMisses(view, a, given, this.mem[Mem.hpChangeAt], this.sharper.strikeReach, this.sharper.shotReach);
    const walked = this.fixes.buffWalk && view.self !== undefined && view.opponent !== undefined ? withBuffWalk(a.selfHero, view.self, view.opponent, live, a.rocks) : live;
    const base = walked !== live ? walked : given;
    const detour = walked !== live && view.self !== undefined && view.opponent !== undefined && buffDetour(a.selfHero, view.self, view.opponent, a.rocks);
    // Easy opening grace (SIM_VERSION 97): starts on each round's first fight tick, ends early when the AI hero is hit.
    if (a.phase !== RoundPhase.fight) this.mem[Mem.openAt] = view.tick + 1;
    else if (view.self !== undefined && view.self.hp < this.mem[Mem.lastHp]) this.mem[Mem.openAt] = -1000;
    const on = this.sharper;
    const kitted = kitUse(this.kit, this.mem, view, a, this.decide(view, a, base, shot), this.level);
    const cmd = avoidTraps(this.level, this.mem, view, a, on.firstMove ? firstMove(this.level, view, a, kitted) : kitted);
    const out = avoidChord(a, a.rocks.length === 0 || view.self === undefined || view.opponent === undefined ? cmd : this.slide(view.tick, view.self, view.opponent, a.rocks, cmd, a.partnerPm >= 0));
    const quietSince = this.mem[Mem.hpChangeAt];
    let walk = detour ? out : zone(this.level, this.mem, view, a, out); // the zoning would undo a walk round a rock
    if (on.shotReach) walk = closeForShot(this.level, quietSince, view, a, out, walk);
    if (on.lineStep) walk = lineStep(this.level, quietSince, view, a, walk);
    const held = wallHoldStep(this.level, this.mem, view, a, footsies(this.level, this.mem, view, a, walk, this.hardMoveOff), this.hardMoveOff, this.fixes.wallReach);
    const struck = on.clinchStrike ? clinchStrike(this.level, quietSince, view, a, held) : held;
    const moved = assistCall(this.level, view, a, gemWalk(this.level, view, a, hyperChain(this.level, a, counterSwap(this.level, view, a, superJump(this.level, view, a, roll(this.level, view, a, hazard(this.level, this.mem, view, a, runStep(this.level, this.mem, view, a, struck))), (n) => this.rng.int(view, n))), this.hyperChainOn)), this.assistCallOn);
    const zoned = minionStrike(view, a, on.strikeReach || on.shotReach ? dropMisses(view, a, moved, quietSince, on.strikeReach, on.shotReach) : moved);
    // A held charge bit never makes a new press: one pressed in the intro (no action then) is dropped, and holding it on makes both
    // melee heroes stand forever (1v1 Arcade stalemates from tick 0). Release for a tick after a press so the next one is an edge.
    const released = (zoned & Cmd.charge) !== 0 && (a.prevCmd & Cmd.charge) !== 0 ? zoned & ~Cmd.charge : zoned;
    // Down held with the Cleanse press casts the PARTNER version (sim cleanse.ts), but the AI presses it for its own debuff: with a
    // partner, Down is let go for that tick and the bench heal (Down + elemental) waits. In 1v1 Down changes nothing, so it stays.
    const purge = cleanse(this.level, view, a);
    const heal = purge ? 0 : benchHeal(this.level, view, a, this.benchHealOn);
    // The heal's Down never rides with a walk-up bit: up+down together reads as no vertical move (ai-bench-heal-clears-up).
    const withElem = heal !== 0 ? (released & ~Cmd.up) | heal : elemental(this.level, view, a) ? released | Cmd.elemental : released;
    const full = purge ? (a.partnerPm >= 0 ? withElem & ~Cmd.down : withElem) | Cmd.cleanse : withElem;
    // Crowd control (flag withCrowdControl; a no-op without `selfCc` / `slotCc`): mash out of a daze, quick-rise from a knockdown,
    // and never press an ability whose CC rider the foe is immune to.
    const escape = ccEscape(this.level, a);
    if (escape !== -1) return escape;
    const final = ccAvoidImmune(this.level, a, full, [slotReady(view, 0, a.snagSlot), slotReady(view, 1, a.snagSlot)]);
    if (easyOpening(this.level, view.tick, this.mem[Mem.openAt])) {
      this.mem[Mem.want0] = 0;
      this.mem[Mem.want1] = 0;
      return final & ~ARCADE_AI_EASY_OPENING_MASK;
    }
    return this.level === AI_EASY ? this.easyPace(final) : final;
  }

  /** Easy slow fingers (SIM_VERSION 105): a wanted primary or secondary press waits ARCADE_AI_EASY_READY_DELAY wanting ticks. */
  private easyPace(final: Command): Command {
    let out = final;
    const slots: readonly [Command, Mem][] = [[Cmd.primary, Mem.want0], [Cmd.secondary, Mem.want1]];
    for (const [bit, slot] of slots) {
      if ((final & bit) === 0) continue;
      const w = this.mem[slot] + 1;
      if (easyPaceReady(w)) this.mem[slot] = 0;
      else {
        this.mem[slot] = w;
        out &= ~bit;
      }
    }
    return out;
  }


  /**
   * Follow-up memory (WP 39f): opens the press window [14] when the foe stands in an own armed Puddle, or when the count
   * of own Gusts [15] fell since last tick (one fired and shoved the foe, or dried up or was doused: a press that costs
   * little). Runs every Arcade tick.
   */
  private followUp(tick: number, a: ArcadeView, opp: FighterView): void {
    const m = this.mem;
    const gusts = a.traps.filter((t) => t.own && t.kind === TrapKind.gust).length;
    // Outside a fight (the round reset clears every trap, so the Gust count drops to 0 then) a window never opens and a
    // leftover one is dropped: no spurious press at the start of a round (SIM_VERSION 38).
    if (a.phase !== RoundPhase.fight) {
      m[Mem.pressUntil] = 0;
      m[Mem.gusts] = gusts;
      return;
    }
    if (gusts < m[Mem.gusts]) m[Mem.pressUntil] = tick + ARCADE_AI_PRESS_GUST_TICKS;
    m[Mem.gusts] = gusts;
    if (foeInOwnPuddle(opp, a.traps)) m[Mem.pressUntil] = Math.max(m[Mem.pressUntil], tick + ARCADE_AI_PRESS_PUDDLE_TICKS);
  }

  /** True when a trap press now plants: free (the caller checks), ready, under the team cap, a fresh press, a free spot. */
  private canPlant(self: FighterView, opp: FighterView, a: ArcadeView): boolean {
    // An own Ember Moth (only exists with withSummons) still lives: no second one.
    if (a.traps.some((t) => t.own && t.kind === TrapKind.moth)) return false;
    // A hero with a minion row (wispera's Mote Swarm) turns every plant into a minion that costs a tithe: not at or below the hp floor.
    if (minionHpAtFloor(a.selfHero, self.hp)) return false;
    return a.trapIn === 0 && a.trapCount < TRAP_TEAM_MAX && (a.prevCmd & Cmd.trap) === 0 && trapSpotFree(self, opp, a.traps, arcadePlayfield());
  }

  private decide(view: ObservationView, a: ArcadeView, base: Command, shot: Command): Command {
    const self = view.self;
    const opp = view.opponent;
    if (self === undefined || opp === undefined) return base;
    const m = this.mem;
    const k = knobsFor(this.level);
    const draw = (n: number): number => this.rng.int(view, n);
    const react = (): number => k[0] + draw(k[1]);
    if (m[Mem.style] < 0) m[Mem.style] = this.style ?? (this.unfavourable ? TURTLE : draw(3));
    // Anti-stalemate: no HP change for ARCADE_AI_STALE_TICKS and Zoner/Turtle play Rushdown (no retreat, close in and charge).
    if (m[Mem.hpSum] !== self.hp + opp.hp) {
      m[Mem.hpChangeAt] = view.tick;
      m[Mem.hpSum] = self.hp + opp.hp;
    }
    const quiet = view.tick - m[Mem.hpChangeAt];
    const stale = quiet >= ARCADE_AI_STALE_TICKS;
    const stale2 = quiet >= ARCADE_AI_STALE2_TICKS;
    const stale3 = quiet >= ARCADE_AI_STALE3_TICKS;
    const style = stale ? RUSHDOWN : (m[Mem.style] as Style);
    const dist = centreDist(self, opp);
    // A stale fight presses: no zoning or corner plant then (a planted trap holds the planter and turns the foe away).
    const found = trapReason(this.level, style, self, opp, dist, m[Mem.lastDist], a.oppRooted, arcadePlayfield());
    const reason = stale && found !== TRAP_ROOT ? TRAP_NONE : found;
    m[Mem.lastDist] = dist;
    this.followUp(view.tick, a, opp);
    const line = shot === 0 || (base & ATTACK) !== 0 ? 0 : diagonalLine(self, opp);
    const axisShot = (base & ATTACK) !== 0 && (base & (Cmd.left | Cmd.right)) !== 0;
    let cmd = line !== 0 ? (base & ~MOVE) | line | shot : axisShot ? base & ~(Cmd.up | Cmd.down) : base;
    cmd = gnarlKiteDir(a.selfHero, self, opp, a.traps) || cmd; // Gnarlroot kite: back toward the sapling
    const far = Math.abs(opp.x - self.x) + Math.abs(opp.y - self.y);
    const free = a.selfStun === 0 && !a.superActive && (self.flags & EntityFlag.frozen) === 0;
    // Apocalypse (flag APOCALYPSE_ENABLED; `apocalypseLeft` is absent while off): a full meter in the window casts it (Normal last 3 s, Hard from the start).
    if (free && a.meter >= METER_MAX && aiWantsApocalypse(this.level, a.apocalypseLeft)) return Cmd.super;
    // Snag (FUN-DESIGN 2.20): the Classic AI never presses the Snag slot (it would waste the long cooldown); `snag` is the
    // throw when it is ready, the opponent is in a lane in range, not guarding, not rooted and not immune.
    const snagBit = a.snagSlot === 0 ? Cmd.primary : a.snagSlot === 1 ? Cmd.secondary : 0;
    cmd &= ~snagBit;
    const lane = snagBit === 0 || (view.cooldowns[a.snagSlot] ?? 1) !== 0 || a.oppGuarding || a.oppRooted > 0 || a.oppRootImmune > 0 ? 0 : snagLane(self, opp);

    // Defence fatigue bookkeeping: a hit on this hero, or a quiet spell without a threat, makes the next defence fresh.
    // Hard (SIM_VERSION 82): only a real hit (hit-stun) resets it; guard chip, damage over time and hazards do not.
    if (this.level >= AI_HARD ? a.selfStun > 0 : self.hp < m[Mem.lastHp]) m[Mem.fatigue] = 0;
    m[Mem.lastHp] = self.hp;
    // Defence: the soonest hit among the enemy shots; one reaction delay and one plan per threat.
    const soon = soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD);
    const t = soon?.t ?? ARCADE_AI_LOOKAHEAD + 1;
    const threat = soon !== undefined;
    // Stone Shell: Rokcore plants slot 3 when a foe shot is about to land.
    if (free && shellPlantWanted(a.selfHero, soon?.t, a.traps) && this.canPlant(self, opp, a)) return plant(cmd);
    if (free && lavaPlantWanted(a.selfHero, dist, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Lava Crack
    if (free && mawPlantWanted(a.selfHero, self, opp, a.oppGuarding, a.oppRooted, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Ashen Maw
    if (free && slimePlantWanted(a.selfHero, dist, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Bloat Slime
    if (free && leechPlantWanted(a.selfHero, self, opp, a.oppGuarding, self.hp, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Brine Leech
    if (free && urchinPlantWanted(a.selfHero, self, opp, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Rime Urchin
    if (free && tusksPlantWanted(a.selfHero, self, opp, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Grave Tusks
    if (free && devilPlantWanted(a.selfHero, self, opp, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Dust Devil
    if (free && chimePlantWanted(a.selfHero, self, opp, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Resonance Chime
    if (free && flutterPlantWanted(a.selfHero, self, opp, a.oppGuarding, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Ember Flutter
    if (free && minionPlantWanted(a.selfHero, self, opp, a.traps) && this.canPlant(self, opp, a)) return plant(cmd); // Minion (wispera's Mote Swarm)
    if (!threat) {
      m[Mem.threatSince] = -1;
      if (view.tick - m[Mem.fatigueAt] >= ARCADE_AI_FATIGUE_RESET_TICKS) m[Mem.fatigue] = 0;
    } else {
      m[Mem.fatigueAt] = view.tick;
      if (m[Mem.threatSince] < 0) {
        const rates = ARCADE_AI_STYLES[style];
        let r = draw(1000) * 1000;
        let plan = PARRY;
        // Defence fatigue (SIM_VERSION 80): every defended threat in a row (at most one per window) blunts the next plan.
        const fatigue = easedFatigueScale(this.level, m[Mem.fatigue]);
        const scale = ((stale2 ? 500 : 1000) * fatigue) / 1000;
        while (plan < NO_PLAN && (r -= ((rates[plan] ?? 0) * (k[2 + plan] ?? 0) * scale) / 1000) >= 0) plan++;
        if (stale3) plan = NO_PLAN;
        m[Mem.threatSince] = view.tick;
        m[Mem.threatReact] = react();
        m[Mem.plan] = plan;
        m[Mem.reflexOk] = draw(1000) < k[7] && !stale2 && m[Mem.fatigue] < ARCADE_AI_FATIGUE_REFLEX_MAX ? 1 : 0;
        if (plan !== NO_PLAN && this.level > AI_EASY && view.tick - m[Mem.fatigueWindowAt] >= ARCADE_AI_FATIGUE_WINDOW) {
          m[Mem.fatigue] = m[Mem.fatigue] + 1;
          m[Mem.fatigueWindowAt] = view.tick;
        }
        m[Mem.guardAt] = plan === PARRY ? 2 + draw(k[5]) : plan === DODGE ? ARCADE_AI_DODGE_AT : ARCADE_AI_GUARD_AT;
      }
      if (free && m[Mem.plan] < NO_PLAN && view.tick - m[Mem.threatSince] >= m[Mem.threatReact]) {
        const stillShot = this.noStillDodge && this.level >= AI_HARD && soon.shot.vx === 0 && soon.shot.vy === 0;
        if (t <= m[Mem.guardAt] && !(stillShot && m[Mem.plan] === DODGE)) {
          if (m[Mem.plan] !== DODGE || a.dashIn !== 0) return Cmd.guard;
          const side = this.level >= AI_HARD && !this.noSidestep ? sidestepBit(self, soon.shot, arcadePlayfield()) : 0;
          return Cmd.dash | (side !== 0 ? side : toward(self, opp));
        }
      }
      if (free && this.level > 0 && m[Mem.reflexOk] === 1 && (soon.shot.vx !== 0 || soon.shot.vy !== 0) && guardReflex(t, view.tick, m[Mem.reflexAt], true)) {
        m[Mem.reflexAt] = view.tick;
        return Cmd.guard;
      }
    }

    if (a.oppStun === 0) m[Mem.superSince] = -1;
    else {
      if (m[Mem.superSince] < 0) {
        m[Mem.superSince] = view.tick;
        m[Mem.superReact] = react();
      }
      const facing = superFacing(self, opp, a.superId);
      if (free && this.level > 0 && a.meter >= SUPER_COST && facing !== 0 && view.tick - m[Mem.superSince] >= m[Mem.superReact]) {
        return (cmd & ~(MOVE | ATTACK)) | facing | Cmd.super;
      }
      if (a.combo > this.level * 2) cmd &= ~ATTACK;
      else if (free && this.level > AI_EASY && a.chargeIn === 0 && far >= CHARGE_AI_MIN_DIST) return Cmd.charge;
      else {
        const pressed = pressStep(self, opp, cmd);
        // Follow-up (Normal and Hard): the base AI has no attack lined up but a slot is ready. A ranged hero steps onto the foe's
        // line (it is still for the stun); a melee hero closes in, never onto its body (SNAG_CLOSE_PX).
        if (pressed !== cmd || this.level === AI_EASY || (cmd & ATTACK) !== 0 || !(slotReady(view, 0, a.snagSlot) || slotReady(view, 1, a.snagSlot))) cmd = pressed;
        else if (a.chargeIn === -1) cmd = alignStep(self, opp, cmd);
        else if (far >= SNAG_CLOSE_PX) cmd = (cmd & ~MOVE) | toward(self, opp);
      }
    }
    // A rooted foe cannot walk out of a super (Hard).
    if (free && this.level >= AI_HARD && a.oppRooted > 0 && a.meter >= SUPER_COST && !threat) {
      const facing = superFacing(self, opp, a.superId);
      if (facing !== 0) return (cmd & ~(MOVE | ATTACK)) | facing | Cmd.super;
    }
    // Tag team, point blank: both sides firing on the same tick clash their shots (no damage) every time, a lockstep loop
    // (2v2 stalemates); a drawn one-in-four skip of the press breaks the symmetry. In 1v1 only once the fight is stale (stage 2).
    if ((a.partnerPm >= 0 || stale2) && (cmd & ATTACK) !== 0 && a.oppStun === 0 && far < CLOSE_PX && draw(4) === 0) {
      cmd &= ~ATTACK;
    }
    // Stage 2: a stale fight walks in even with a shot on the way (the defence only ever retreated).
    if (stale2 && free && threat && (cmd & MOVE) === 0) cmd |= toward(self, opp);
    if (!free || threat) return cmd;
    // Hard never stands inside the foe (no pushbox): overlapped boxes step apart, the attack still goes out (QA r66/r67 wall pin).
    // Not in a stale fight: a short-reach melee hero (nykra 70 px) only connects overlapped, so the step-apart and the walk-in
    // dithered at the touching edge forever (nykra vs vortigal stalemates, ideas/done/ai-hard-stalemate-findings.md).
    if (this.level >= AI_HARD && (this.hardMoveOff & HARD_MOVE_STEP_APART) === 0 && !stale && a.oppStun === 0 && a.oppRooted === 0) {
      const apart = stepApart(self, opp, arcadePlayfield());
      if (apart !== 0) return (cmd & ~MOVE) | apart;
    }
    // Easy and Normal: a stale fight with the boxes overlapped (typically both stuck in a wall corner): step apart so a hit can land.
    if (stale && this.level < AI_HARD && a.oppStun === 0 && a.oppRooted === 0) {
      const apart = stepApart(self, opp, arcadePlayfield());
      if (apart !== 0) return (cmd & ~(MOVE | ATTACK)) | apart;
    }
    if (lane !== 0) return (cmd & ~(MOVE | ATTACK)) | lane | snagBit;
    // Stage 3: nothing is held back any more; super, Charge (whatever the foe's guard), a trap and a dash in.
    if (stale3 && a.oppStun === 0) {
      const facing = a.meter >= SUPER_COST ? superFacing(self, opp, a.superId) : 0;
      if (facing !== 0) return (cmd & ~(MOVE | ATTACK)) | facing | Cmd.super;
      if (a.chargeIn === 0 && far >= CHARGE_AI_MIN_DIST) return Cmd.charge;
      if (this.canPlant(self, opp, a)) return plant(cmd);
      if (a.dashIn === 0 && far > ARCADE_AI_FAR_PX) return (cmd & ~MOVE) | Cmd.dash | toward(self, opp);
    }
    // Snag ready but the boxes overlap: step away to open a gap for the throw (else two Snag heroes freeze in place).
    if (snagBit !== 0 && (view.cooldowns[a.snagSlot] ?? 1) === 0 && !a.oppGuarding && a.oppRooted === 0 && a.oppRootImmune === 0 && boxesOverlap(self, opp)) {
      const asked = opp.x + opp.w / 2 >= self.x + self.w / 2 ? Cmd.left : Cmd.right;
      return (cmd & ~(MOVE | ATTACK)) | (this.fixes.snagRoom ? snagApart(self, opp, asked, arcadePlayfield()) : asked);
    }
    // A rooted foe cannot walk off a trap planted on it (Hard; no draw).
    if (reason === TRAP_ROOT && this.canPlant(self, opp, a)) return plant(cmd);
    // Follow-up (WP 39f, Normal and Hard): press a foe held by its Puddle or shoved by its Gust (a Charge, else close in).
    if (this.level > AI_EASY && view.tick < m[Mem.pressUntil] && a.oppStun === 0 && a.oppRooted === 0) {
      if (a.chargeIn === 0 && far >= CHARGE_AI_MIN_DIST && !a.oppGuarding) return Cmd.charge;
      if ((cmd & ATTACK) === 0 && far >= (a.chargeIn === -1 ? ARCADE_AI_PRESS_RANGED_PX : SNAG_CLOSE_PX)) return (cmd & ~MOVE) | toward(self, opp);
    }
    // Counter (Hard): a fire shot douses a foe Puddle or Gust between the two (the shot auto-faces the foe).
    if (this.level >= AI_HARD && a.fireShot && shot !== 0 && a.snagSlot !== 0 && trapToDouse(self, opp, a.traps)) {
      return (cmd & ~(MOVE | ATTACK)) | shot;
    }
    // A rooted opponent cannot walk away: a melee hero closes in (a Charge from afar).
    // Not onto its body: a melee box starts at the edge, so two overlapped fighters never hit (stalemates); stop at SNAG_CLOSE_PX.
    if (a.oppRooted > 0 && a.chargeIn !== -1 && far >= SNAG_CLOSE_PX) {
      return a.chargeIn === 0 && far >= CHARGE_AI_MIN_DIST ? Cmd.charge : (cmd & ~MOVE) | toward(self, opp);
    }
    const pm = (self.hp * 1000) / self.maxHp;
    // Tags in the healthier bench hero (3v3: Tag 2 when the other one is healthier; WP-arcade-3v3).
    const tag = tagChoice(this.level, a.tagIn, pm, a.partnerPm, a.partner2Pm);
    // While the team's assist is on screen the sim refuses a tag, so the rest of the plan runs instead.
    if (tag !== 0 && (a.assist?.own.phase ?? 0) === 0) return cmd | (tag === 2 ? Cmd.swap2 : Cmd.swap1);
    // Traps: an approaching foe in the personality's band, or own back to a wall, at the level's rate per tick.
    if (reason !== TRAP_NONE && reason !== TRAP_ROOT && this.canPlant(self, opp, a) && draw(1000) < ARCADE_AI_TRAP_RATE[this.level]) return plant(cmd);
    if (a.chargeIn === 0 && far >= CHARGE_AI_MIN_DIST && chargeSensible(style === RUSHDOWN, a.oppGuarding)) return Cmd.charge;
    if (a.dashIn === 0 && style === RUSHDOWN && far > ARCADE_AI_FAR_PX && draw(1000) < k[6]) {
      return (cmd & ~MOVE) | Cmd.dash | toward(self, opp);
    }
    if (a.weatherIn === 0 && a.weatherCharge >= WEATHER_CHARGE_FULL && weatherSensible(this.level, this.unfavourable, pm)) return cmd | Cmd.weather;
    // Spacing: melee closes in when it has no move (Normal and Hard); a ranged hero backs off from a close foe (Hard; Rushdown never).
    // In a stale fight an idle ranged hero walks at the foe: two ranged heroes off each other's lines otherwise stand forever.
    if (this.level > 0 && (cmd & ATTACK) === 0 && a.oppStun === 0 && a.oppRooted === 0) {
      const ranged = a.chargeIn === -1;
      if (ranged && stale && (cmd & MOVE) === 0) return cmd | toward(self, opp);
      if (!ranged ? (cmd & MOVE) === 0 : this.level >= AI_HARD && (this.hardMoveOff & HARD_MOVE_BACK_OFF) === 0 && style !== RUSHDOWN) {
        const bit = spacingBit(self, opp, ranged, arcadePlayfield());
        if (bit !== 0) return (cmd & ~MOVE) | bit;
      }
    }
    return cmd;
  }

  /** Rock slide (`slide` in arcade-movement.ts); kept as a method for the rock tests. */
  private slide(tick: number, self: FighterView, opp: FighterView, rocks: readonly RockView[], cmd: Command, tagTeam: boolean): Command {
    return slide(this.mem, tick, self, opp, rocks, cmd, tagTeam, this.fixes.rockRoom);
  }

  save(): AgentState {
    return { mem: [...this.mem], rng: this.rng.save() };
  }

  /** Inverse of save(); null resets. Throws on a state that is not a record. */
  load(state: AgentState): void {
    const rec = stateRecord(state ?? { mem: FRESH, rng: null }, 'ArcadeTactics');
    const mem = [...(rec['mem'] as number[])];
    // An older save pads with 0, except `openAt`: no grace (-1000), as a fresh agent first seen mid-round, and the two `want` slots: ready.
    while (mem.length < FRESH.length) mem.push(mem.length === (Mem.openAt as number) ? -1000 : mem.length > (Mem.openAt as number) ? ARCADE_AI_EASY_READY_DELAY : 0);
    this.mem = mem as Memory;
    this.rng.load(rec['rng'] ?? null);
  }
}
