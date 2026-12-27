import { type Command, NO_COMMAND } from '../sim/commands';
import { GEMS_PER_ROUND, GEM_KINDS } from '../data/gems';
import { gemTeamIdx } from '../sim/systems/arcade/gem-power';
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, cooldownIdx, EntityFlag, EntityKind, GemF, GEM_STRIDE, GemT, HazardF, TEAM_STRIDE, TeamField, TRAP_WORLD_MAX, TrapF, World, type SimState } from '../sim/state';
import type { SimWorld } from '../sim/world';
import { MagicSpell } from '../data/arcade-magic';
import { elementalSpell, withMagicWait } from '../sim/magic-read';
import { CHIME_OWNER, TrapKind, APOCALYPSE_ENABLED, APOCALYPSE_USED_FLAG, APOCALYPSE_WINDOW_TICKS, ARCADE_SNAG_SLOT, RoundPhase, CC_RIDERS, CcKind, ELEMENTAL_COOLDOWN_TICKS, FREEZE_RIDER_ENABLED, SNAG_FIRE_ABILITIES } from '../data/arcade';
import { CHARACTERS } from '../data/characters';
import { drawnExtraOfSlug } from '../data/size';
import { isArcade, now, roundPhase } from '../sim/clock';
import { Press, pressAge } from '../sim/systems/arcade/buffer';
import { ccLevel, ccOn } from '../sim/systems/arcade/cc-state';
import { otOn } from '../sim/systems/arcade/over-time';
import { StatusField, StatusId, statusBase, statusSlot } from '../sim/systems/status';
import { RANGED } from '../sim/systems/arcade/meter';
import { isRunning, runBreakOn, runsAway } from '../sim/systems/arcade/run-move';
import { isGuarding } from '../sim/systems/arcade/stun';
import { superSpecOf } from '../sim/systems/arcade/super';
import { kindOf, patchRects, stageOf } from '../sim/systems/arcade/terrain';
import { trapCount } from '../sim/systems/arcade/trap';
import { magicOn } from '../sim/systems/arcade/magic';
import { freezeTarget } from '../sim/systems/arcade/spell-freeze';
import { removeTarget } from '../sim/systems/arcade/spell-remove';
import { hasSlow } from '../sim/systems/debuffs';
import { arcadeLeft, hazardField, trapField } from '../sim/arcade-read';
import { assistObservation, type AssistObservation } from './observation-assist';

/** Read-only snapshot of one fighter; plain numbers, never aliases sim arrays. */
export interface FighterView {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly flags: number;
  readonly alive: boolean;
}

function drawnExtraOfDef(s: SimState, f: FighterView | undefined): number {
  return f === undefined ? 0 : drawnExtraOfSlug(CHARACTERS[s.defId[f.id] ?? 0]?.id ?? '');
}

/** `{ wallExtra }` only when non-zero, so a view of two unlisted heroes is the same object as before SIM_VERSION 121. */
function wallExtraOf(s: SimState, self: FighterView | undefined, opp: FighterView | undefined): { wallExtra?: number } {
  const e = drawnExtraOfDef(s, self) + drawnExtraOfDef(s, opp);
  return e === 0 ? {} : { wallExtra: e };
}

/** Read-only facade over a SimWorld for one side. Mutable arrays are never exposed. */
export interface ObservationView {
  readonly side: 0 | 1;
  readonly tick: number;
  /** The side's active fighter, or undefined when none is on the field. */
  readonly self: FighterView | undefined;
  readonly opponent: FighterView | undefined;
  /** Ticks until each ability slot of this side is ready (0 = ready). */
  readonly cooldowns: readonly number[];
  /** The match seed, so an agent can seed its own stream (`AgentRng`); agents never draw from the sim's streams. */
  readonly matchSeed: number;
  /** Arcade state both players can see on the HUD (FUN-DESIGN 2.11); absent in Classic. */
  readonly arcade?: ArcadeView;
}

/**
 * Read-only copy of the visible Arcade state for one side: nothing a human could not read off the screen. Stun is in
 * game ticks left (0 = free), `freeze` in `W.tick` ticks left of a hit-stop or super freeze. Own cooldowns are
 * `ObservationView.cooldowns` (game ticks in Arcade).
 */
export interface ArcadeView {
  readonly meter: number;
  readonly oppMeter: number;
  readonly selfStun: number;
  /** Game ticks left of this side's block-stun (counter-swap-ai-dark); absent reads as 0. */
  readonly selfBlockStun?: number;
  readonly oppStun: number;
  readonly freeze: number;
  /** Live combo hits of this side (on the opponent) and of the opponent (on this side). */
  readonly combo: number;
  readonly oppCombo: number;
  /** This side's super is running (its caster cannot act until it ends). */
  readonly superActive: boolean;
  /** The id of the super this side's fighter casts (`SuperSpec.id`; 0 is the generic Elemental Burst). */
  readonly superId: number;
  /** Sum of both fighters' drawn overhang allowances in px (`CHARACTER_DRAWN_EXTRA_PX`; Hard AI wall hold); absent reads as 0. */
  readonly wallExtra?: number;
  /** Game ticks left in the round while this side may call the Apocalypse (flag on, fight, window, unused, not sudden death; meter not checked); absent otherwise. */
  readonly apocalypseLeft?: number;
  /** Round phase (a `RoundPhase`, FUN-DESIGN 2.10): only `fight` (1) lets anyone act. */
  readonly phase: number;
  /**
   * This side's last command as the sim recorded it, and the game ticks since its last primary and secondary press (-1:
   * none, or used by a super chord), so an agent can see whether a press would complete a chord (FUN-DESIGN 2.12).
   */
  readonly prevCmd: Command;
  readonly primaryAge: number;
  readonly secondaryAge: number;
  /**
   * Every live enemy projectile and melee box on the field, in entity id order (WP-arcade-ai-personalities): position,
   * size and velocity per game tick (a melee box has none). Only what the screen shows; the AI predicts from it.
   */
  readonly shots: readonly ShotView[];
  /** Game ticks until this side's dash and weather are ready (0: ready now). */
  readonly dashIn: number;
  readonly weatherIn: number;
  /** Game ticks until this side's melee Charge is ready (0: now), or -1 for a ranged hero, which has none (FUN-DESIGN 2.17). */
  readonly chargeIn: number;
  /**
   * Run Away / Run Towards (FUN-DESIGN 2.29; absent in a hand-built view, which means the agent never runs): game ticks until Run is
   * ready (0: now; its cooldown counts from the end of a run), whether a run is on now, and whether this hero's run is a Run Away
   * (a ranged hero) rather than a Run Towards.
   */
  readonly runIn?: number;
  readonly running?: boolean;
  readonly runAway?: boolean;
  /** Present (true) only with flag experimentalRunStunBreak: a Run press ends a stun that is not a Super's. */
  readonly runBreak?: boolean;
  /** This side's weather charge, 0..WEATHER_CHARGE_FULL; weather needs it full (FUN-DESIGN 2.14). */
  readonly weatherCharge: number;
  /**
   * Tag team (FUN-DESIGN 2.6): game ticks until this side may tag (0: now), and the HP per mille of the partner a
   * `Cmd.swap1` tag brings in (the first living teammate in roster order, `tagTargets`; -1 when there is none);
   * `partner2Pm` the same for `Cmd.swap2`, the other bench hero in 3v3 (WP-arcade-3v3; always -1 in 1v1 and 2v2).
   */
  readonly tagIn: number;
  readonly partnerPm: number;
  readonly partner2Pm: number;
  /**
   * Bench heal (support slice B; absent in a hand-built view, which means the agent never casts it): game ticks until the
   * team's shared support pool is ready (0: now), or -1 when the heal would be refused (no living bench partner, or the
   * partner is already at its `restCap`).
   */
  readonly benchHealIn?: number;
  /** Slug of this side's active hero ('' with none); the AI's bench-heal skip list reads it. */
  readonly selfHero?: string;
  /**
   * The rocks (FUN-DESIGN 2.15) this side cannot cross: the earth patches when the stage is earth and this side's
   * fighter is not of the earth element, else none. Fresh plain rectangles.
   */
  readonly rocks: readonly RockView[];
  /**
   * Snag (FUN-DESIGN 2.20): the slot (0 or 1) of this side's Snag throw, or -1 for a hero without one; whether the
   * opponent holds guard (a guard wastes the throw); game ticks left of the opponent's root and of its root immunity.
   */
  readonly snagSlot: number;
  readonly oppGuarding: boolean;
  readonly oppRooted: number;
  readonly oppRootImmune: number;
  /**
   * Traps (WP 39c): every live trap on the field in table order (the rings the screen shows, both teams); game ticks
   * until this side's fighter may plant again (0: now) and its team's live traps (the cap is TRAP_TEAM_MAX); whether
   * this side's primary is a fire shot (it douses foe Puddles and Gusts).
   */
  readonly traps: readonly TrapView[];
  readonly trapIn: number;
  readonly trapCount: number;
  readonly fireShot: boolean;
  /**
   * Elemental ability (FUN-DESIGN 2.24): this side's hero's element (`kindOf`: 1 fire, 2 water, 3 earth, 4 air, 5 void;
   * 0 none), game ticks until its elemental ability is ready (0: now; -1: none, a void hero), game ticks left of its own
   * Snag root, whether it is slowed (a Puddle, Ice Blast or tidal slow) and whether the opponent's super is running.
   */
  readonly elemKind: number;
  readonly elemIn: number;
  /**
   * withMagic only (M7b; absent with the flag off): whether this hero's elemental cast has a target right now, using the
   * sim's own checks: water Freeze (`freezeTarget`: foe in range, not root-immune) or void Remove (`removeTarget`: a foe trap in reach).
   */
  readonly elemTarget?: boolean;
  /** Game ticks until the common Cleanse (Cmd.cleanse) is ready (0: now). */
  readonly cleanseIn: number;
  readonly selfRooted: number;
  readonly selfSlowed: boolean;
  readonly oppSuperActive: boolean;
  /**
   * Crowd control (flag withCrowdControl; all three are absent unless the flag is on, so the AI input of a flag-off match is
   * unchanged): the CC on this side's fighter and on the opponent, `foeCcImmune` the bits `1 << CcKind` of the CC kinds the
   * opponent is diminishing-returns immune to now, and `slotCc` the CcKind (0: none) the rider of this side's ability slots
   * 0 and 1 would apply.
   */
  readonly selfCc?: CcView;
  readonly foeCc?: CcView;
  readonly foeCcImmune?: number;
  readonly slotCc?: readonly [number, number];
  /**
   * Over time (flag withOverTime; absent unless the flag is on, so the AI input of a flag-off match is unchanged): burning
   * stacks (0: none) and whether venom is on this side's fighter, and the foe's burning stacks and whether it has mending.
   */
  readonly selfBurn?: number;
  readonly selfVenom?: boolean;
  /** Bleed stacks (0: none) and whether static is on this side's fighter (same flag gate as selfBurn). */
  readonly selfBleed?: number;
  readonly selfStatic?: boolean;
  readonly foeBurn?: number;
  readonly foeMending?: boolean;
  /** The live stage hazard (systems/arcade/hazard.ts: its warning shading and its strike are on screen), or undefined. */
  readonly hazard: HazardView | undefined;
  /**
   * Element gems the AI may walk to (slice G5; absent unless the gem block exists, so a gems-off input is unchanged): the centres
   * of the untaken gems when this side's hero is of the stage element and its team has a power kind left to take, else none.
   */
  readonly gems?: readonly GemView[];
  /** Assist block view (flag yAssist; absent otherwise, so a flag-off input is unchanged). */
  readonly assist?: AssistObservation;
}

/** One walkable gem as `ArcadeView.gems` lists it: its centre. */
export interface GemView {
  readonly x: number;
  readonly y: number;
}

/**
 * One fighter's crowd control as `ArcadeView.selfCc` and `foeCc` show it: the CcKind (0: none; a hard CC, else a silence),
 * game ticks left and game ticks since it started. Only the statuses the screen shows.
 */
export interface CcView {
  readonly kind: number;
  readonly left: number;
  readonly age: number;
}

/**
 * The live stage hazard as `ArcadeView.hazard` shows it: its kind (1 fire lava lane, 2 water tide, 3 earth rockfall,
 * 4 air gust), its box, its drift direction (-1, 0 or 1) and game ticks until it strikes (0: active now).
 */
export interface HazardView {
  readonly kind: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly dir: number;
  readonly strikeIn: number;
}

/**
 * One trap as `ArcadeView.traps` lists it: its `TrapKind`, the top-left of its TRAP_BOX_PX square, whether this side
 * owns it, game ticks until it arms (0: armed) and until its fuse or life ends.
 */
export interface TrapView {
  readonly kind: number;
  readonly x: number;
  readonly y: number;
  readonly own: boolean;
  readonly armIn: number;
  readonly left: number;
  /**
   * Set only for a Resonance Chime waiting on its second ring (an Echo-owned Gust with armAt < 0; a Dust Devil is also a Gust with armAt < 0
   * but its owner is not Echo): game ticks until ring 2. Absent on every other trap, so a flag-off view is unchanged.
   */
  readonly ringIn?: number;
  /** Set only for an armed Minion (kind 6; its `armAt` holds -hp): its hit points left. Absent on every other trap and while it is still arming. */
  readonly minionHp?: number;
}

/** One rock as `ArcadeView.rocks` lists it; plain numbers. */
export interface RockView {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** One enemy projectile or melee box as `ArcadeView.shots` lists it; plain numbers. */
export interface ShotView {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly vx: number;
  readonly vy: number;
}

/** Burning stacks on `f` (0: none). */
function burnOf(s: SimState, f: FighterView | undefined, id: number = StatusId.burning): number {
  if (f === undefined) return 0;
  const slot = statusSlot(s, f.id, id);
  return slot < 0 ? 0 : (s.status[statusBase(f.id, slot) + StatusField.mag] ?? 1);
}

const CC_NONE: CcView = { kind: 0, left: 0, age: 0 };
/** CC status id per CcKind (index = kind); the hard CCs come before the silence in the read order. */
const CC_STATUS = [0, StatusId.dazed, StatusId.iced, StatusId.downed, StatusId.silenced] as const;

function ccOf(s: SimState, f: FighterView | undefined, g: number): CcView {
  if (f === undefined) return CC_NONE;
  for (const kind of [CcKind.daze, CcKind.iced, CcKind.downed, CcKind.silenced]) {
    const slot = statusSlot(s, f.id, CC_STATUS[kind]);
    if (slot < 0) continue;
    const b = statusBase(f.id, slot);
    return { kind, left: Math.max(0, (s.status[b + StatusField.expire] ?? 0) - g), age: g - (s.status[b + StatusField.start] ?? 0) };
  }
  return CC_NONE;
}

/** The CcKind each ability slug's hit rider applies. */
const RIDER_KIND = new Map<string, number>(CC_RIDERS.filter((r) => r.kind !== CcKind.frozen || FREEZE_RIDER_ENABLED).map((r) => [r.slug, r.kind]));

function slotKinds(s: SimState, self: FighterView | undefined): readonly [number, number] {
  const abil = self === undefined ? undefined : CHARACTERS[s.defId[self.id] ?? 0]?.abilities;
  return [RIDER_KIND.get(abil?.[0] ?? '') ?? 0, RIDER_KIND.get(abil?.[1] ?? '') ?? 0];
}

function fighterOf(world: SimWorld, team: number): FighterView | undefined {
  const s = world.state;
  for (let i = 0; i < s.kind.length; i++) {
    const flags = s.flags[i] ?? 0;
    if (s.kind[i] !== EntityKind.character || s.team[i] !== team) continue;
    if ((flags & EntityFlag.alive) === 0 || (flags & EntityFlag.benched) !== 0) continue;
    return {
      id: i,
      x: s.x[i] ?? 0,
      y: s.y[i] ?? 0,
      w: s.w[i] ?? 0,
      h: s.h[i] ?? 0,
      hp: s.hp[i] ?? 0,
      maxHp: s.maxHp[i] ?? 0,
      flags,
      alive: true,
    };
  }
  return undefined;
}

/**
 * The HP per mille of the heroes Tag 1 and Tag 2 bring in: the living teammates in roster order (`tagTargets`), -1 for
 * none. With no active hero: the roster order, a downed hero as -1.
 */
function partnersPm(s: SimState, members: readonly number[], self: FighterView | undefined): { partnerPm: number; partner2Pm: number } {
  const pm = (i: number): number => ((s.flags[i] ?? 0) & EntityFlag.dead) !== 0 ? -1 : Math.floor(((s.hp[i] ?? 0) * 1000) / (s.maxHp[i] ?? 1));
  const others = members.filter((m) => m !== self?.id).map(pm);
  const order = self === undefined ? others : others.filter((p) => p >= 0);
  return { partnerPm: order[0] ?? -1, partner2Pm: order[1] ?? -1 };
}

function benchHealIn(s: SimState, side: number, members: readonly number[], self: FighterView | undefined, g: number): number {
  const partner = self === undefined ? undefined : members.find((m) => m !== self.id);
  if (partner === undefined || (s.hp[partner] ?? 0) >= Math.min(s.restCap[partner] ?? 0, s.maxHp[partner] ?? 0)) return -1;
  return Math.max(0, (s.arcade[ARCADE_TEAM_BASE + side * ARCADE_T + ArcadeT.supportReadyAt] ?? 0) - g);
}

/** `{apocalypseLeft}` while the Apocalypse window is open for `side` (see ArcadeView), else nothing (so the flag-off view is unchanged). */
function apocalypseLeftOf(s: SimState, side: number): { apocalypseLeft?: number } {
  if (!APOCALYPSE_ENABLED) return {};
  const w = (f: number): number => s.arcade[ARCADE_WORLD_BASE + f] ?? 0;
  const left = w(ArcadeW.roundTimer);
  const used = (s.arcade[ARCADE_TEAM_BASE + side * ARCADE_T + ArcadeT.pressUsed] ?? 0) & APOCALYPSE_USED_FLAG;
  if (roundPhase(s) !== RoundPhase.fight || w(ArcadeW.sudden) !== 0 || left <= 0 || left > APOCALYPSE_WINDOW_TICKS || used !== 0) return {};
  return { apocalypseLeft: left };
}

function arcadeViewOf(
  world: SimWorld,
  s: SimState,
  side: number,
  self: FighterView | undefined,
  opp: FighterView | undefined,
): ArcadeView {
  const a = s.arcade;
  const g = now(s);
  const team = (t: number, f: number): number => a[ARCADE_TEAM_BASE + t * ARCADE_T + f] ?? 0;
  const left = (f: FighterView | undefined, field: number): number =>
    f === undefined ? 0 : arcadeLeft(s, f.id, field, g);
  const elemKind = self === undefined ? 0 : kindOf(s, self.id);
  const shots: ShotView[] = [];
  const members: number[] = [];
  for (let i = 0; i < s.kind.length; i++) {
    const k = s.kind[i];
    const f = s.flags[i] ?? 0;
    if (k === EntityKind.character && s.team[i] === side && (f & EntityFlag.alive) !== 0) members.push(i);
    // A freed slot is cleared (kind 0, a character), so a projectile kind is a live projectile.
    if (k === EntityKind.projectile && s.team[i] !== side) {
      shots.push({ x: s.x[i] ?? 0, y: s.y[i] ?? 0, w: s.w[i] ?? 0, h: s.h[i] ?? 0, vx: s.vx[i] ?? 0, vy: s.vy[i] ?? 0 });
    }
  }
  return {
    meter: team(side, ArcadeT.meter),
    oppMeter: team(1 - side, ArcadeT.meter),
    selfStun: left(self, ArcadeE.stunUntil),
    selfBlockStun: left(self, ArcadeE.blockUntil),
    oppStun: left(opp, ArcadeE.stunUntil),
    freeze: Math.max(
      0,
      (a[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] ?? 0) - (s.world[World.tick] ?? 0),
    ),
    combo: team(side, ArcadeT.comboHits),
    oppCombo: team(1 - side, ArcadeT.comboHits),
    superActive: team(side, ArcadeT.superState) !== 0,
    superId: self === undefined ? 0 : superSpecOf(s, self.id).id,
    ...wallExtraOf(s, self, opp),
    phase: roundPhase(s),
    ...apocalypseLeftOf(s, side),
    prevCmd: team(side, ArcadeT.prevCmd),
    primaryAge: pressAge(s, side, Press.primary),
    secondaryAge: pressAge(s, side, Press.secondary),
    shots,
    dashIn: left(self, ArcadeE.dashReadyAt),
    weatherIn: left(self, ArcadeE.weatherReadyAt),
    chargeIn: RANGED[s.defId[self?.id ?? 0] ?? 0] ? -1 : left(self, ArcadeE.chargeReadyAt),
    runIn: left(self, ArcadeE.runReadyAt),
    running: self !== undefined && isRunning(s, self.id),
    runAway: self !== undefined && runsAway(s, self.id),
    ...(runBreakOn(s) && { runBreak: true }),
    weatherCharge: team(side, ArcadeT.weatherCharge),
    tagIn: Math.max(0, (s.teams[side * TEAM_STRIDE + TeamField.swapCooldownUntil] ?? 0) - g),
    ...partnersPm(s, members, self),
    benchHealIn: withMagicWait(s, side, MagicSpell.Heal, benchHealIn(s, side, members, self, g)),
    selfHero: self === undefined ? '' : CHARACTERS[s.defId[self.id] ?? 0]?.id ?? '',
    rocks: stageOf(s) === 3 && self !== undefined && kindOf(s, self.id) !== 3 ? patchRects(s) : [],
    snagSlot: self === undefined ? -1 : (ARCADE_SNAG_SLOT[CHARACTERS[s.defId[self.id] ?? 0]?.id ?? ''] ?? -1),
    oppGuarding: opp !== undefined && isGuarding(s, opp.id),
    oppRooted: left(opp, ArcadeE.rootUntil),
    oppRootImmune: left(opp, ArcadeE.rootImmuneUntil),
    traps: trapsOf(s, side, g),
    trapIn: left(self, ArcadeE.trapReadyAt),
    trapCount: trapCount(s, side),
    fireShot: self !== undefined && SNAG_FIRE_ABILITIES.includes(CHARACTERS[s.defId[self.id] ?? 0]?.abilities[0] ?? ''),
    elemKind,
    elemIn: (ELEMENTAL_COOLDOWN_TICKS[elemKind] ?? 0) === 0 && !(magicOn(s) && elemKind === 5) ? -1 : withMagicWait(s, side, elementalSpell(elemKind), left(self, ArcadeE.elemReadyAt)),
    ...(magicOn(s) && { elemTarget: self !== undefined && ((elemKind === 2 && freezeTarget(world, side, self.id) >= 0) || (elemKind === 5 && removeTarget(world, side, self.id) >= 0)) }),
    cleanseIn: withMagicWait(s, side, MagicSpell.Cleanse, left(self, ArcadeE.cleanseReadyAt)),
    selfRooted: left(self, ArcadeE.rootUntil),
    selfSlowed: self !== undefined && (left(self, ArcadeE.trapSlowUntil) > 0 || hasSlow(s.status, self.id)),
    oppSuperActive: team(1 - side, ArcadeT.superState) !== 0,
    hazard: hazardOf(s, g),
    ...(s.gems.length > 0 && { gems: gemsOf(s, side, self) }),
    ...(s.assist.length > 0 && { assist: assistObservation(s, side === 0 ? 0 : 1) }),
    ...(ccOn(s) && {
      selfCc: ccOf(s, self, g),
      foeCc: ccOf(s, opp, g),
      foeCcImmune: opp === undefined ? 0 : [CcKind.daze, CcKind.iced, CcKind.downed, CcKind.silenced].reduce((m, kind) => (ccLevel(s, opp.id, kind - 1) >= 2 ? m | (1 << kind) : m), 0),
      slotCc: slotKinds(s, self),
    }),
    ...(otOn(s) && {
      selfBurn: burnOf(s, self),
      selfVenom: self !== undefined && statusSlot(s, self.id, StatusId.venom) >= 0,
      selfBleed: burnOf(s, self, StatusId.bleed),
      selfStatic: self !== undefined && statusSlot(s, self.id, StatusId.static) >= 0,
      foeBurn: burnOf(s, opp),
      foeMending: opp !== undefined && statusSlot(s, opp.id, StatusId.mending) >= 0,
    }),
  };
}

/** Untaken gems this side's hero can use: it is of the stage element and the team's used-kinds mask is not full. */
function gemsOf(s: SimState, side: number, self: FighterView | undefined): GemView[] {
  const out: GemView[] = [];
  if (self === undefined || stageOf(s) !== kindOf(s, self.id)) return out;
  if (((s.gems[gemTeamIdx(s.team[self.id] ?? side, GemT.used)] ?? 0) & ((1 << GEM_KINDS) - 1)) === (1 << GEM_KINDS) - 1) return out;
  for (let i = 0; i < GEMS_PER_ROUND; i++) {
    if ((s.gems[i * GEM_STRIDE + GemF.taken] ?? 0) === 0) out.push({ x: s.gems[i * GEM_STRIDE + GemF.x] ?? 0, y: s.gems[i * GEM_STRIDE + GemF.y] ?? 0 });
  }
  return out;
}

/** The live hazard of the world block at game tick `g`, or undefined when none is live. */
function hazardOf(s: SimState, g: number): HazardView | undefined {
  const at = (f: number): number => hazardField(s, f);
  const kind = at(HazardF.kind);
  if (kind === 0) return undefined;
  const strikeAt = at(HazardF.strikeAt);
  return {
    kind,
    x: at(HazardF.x),
    y: at(HazardF.y),
    w: at(HazardF.w),
    h: at(HazardF.h),
    dir: at(HazardF.dir),
    strikeIn: strikeAt === 0 ? 0 : Math.max(1, strikeAt - g),
  };
}

/** The live traps of the world trap table in slot order, for `side` at game tick `g`. */
function trapsOf(s: SimState, side: number, g: number): TrapView[] {
  const out: TrapView[] = [];
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const kind = trapField(s, slot, TrapF.kind);
    if (kind === 0) continue;
    const armAt = trapField(s, slot, TrapF.armAt);
    const ring = kind === TrapKind.gust && armAt < 0 && CHARACTERS[s.defId[trapField(s, slot, TrapF.owner)] ?? 0]?.id === CHIME_OWNER;
    out.push({
      kind,
      x: trapField(s, slot, TrapF.x),
      y: trapField(s, slot, TrapF.y),
      own: trapField(s, slot, TrapF.team) === side,
      armIn: Math.max(0, armAt - g),
      left: Math.max(0, trapField(s, slot, TrapF.endAt) - g),
      ...(kind === TrapKind.minion && armAt < 0 && { minionHp: -armAt }),
      ...(ring && { ringIn: Math.max(0, trapField(s, slot, TrapF.endAt) - g) }),
    });
  }
  return out;
}

export function createObservationView(world: SimWorld, side: 0 | 1): ObservationView {
  const s = world.state;
  const tick = s.world[World.tick] ?? 0;
  const gameTick = now(s);
  const self = fighterOf(world, side);
  const opponent = fighterOf(world, 1 - side);
  return {
    side,
    tick,
    matchSeed: s.world[World.matchSeed] ?? 0,
    self,
    opponent,
    // The active character's own cooldowns (legacy abilitiesInfo is per character).
    cooldowns: Array.from({ length: 4 }, (_, k) =>
      self === undefined ? 0 : Math.max(0, (s.abil[cooldownIdx(self.id, k)] ?? 0) - gameTick),
    ),
    ...(isArcade(s) && { arcade: arcadeViewOf(world, s, side, self, opponent) }),
  };
}

/** The slice of an Agent that collectCommands needs (structural, so this file need not import agent.ts: no cycle). */
interface Observer {
  observe(view: ObservationView, tick: number): Command;
}

/**
 * Runs one agent per side and returns the command pair for `step`. Reads the world only: SimState is mutated by
 * `step` alone, so consulting agents (or not) never changes the state or its hash.
 */
export function collectCommands(
  world: SimWorld,
  agents: readonly [Observer | undefined, Observer | undefined],
): [Command, Command] {
  const tick = world.state.world[World.tick] ?? 0;
  const out: [Command, Command] = [NO_COMMAND, NO_COMMAND];
  for (const side of [0, 1] as const) {
    out[side] = agents[side]?.observe(createObservationView(world, side), tick) ?? NO_COMMAND;
  }
  return out;
}
