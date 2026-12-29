/**
 * Test support only (never imported by production code): seeded random 2v2 and 3v3 Arcade fights with a rule check after
 * every tick (team-fights-rules.test.ts). Besides `step`, the driver edits state between ticks to reach rare cases sooner:
 * it fills the hyper meter and the weather charge, and puts a fighter on a gem of its own element.
 */
import { ABILITIES_B } from '../../../data/abilities-b';
import { JUGGLE_LIMIT, METER_MAX } from '../../../data/arcade';
import { ASSIST_TABLE } from '../../../data/arcade-assist';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { seedSfc32 } from '../../../rng/seed';
import type { Sfc32 } from '../../../rng/sfc32';
import { inFight, now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type SimEvent } from '../../events';
import { hash } from '../../hash';
import { createMatch, type MatchSetup } from '../../match';
import { checkInvariants } from '../../sim-property-checks';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ASSIST_T, ASSIST_TEAM_BASE, ArcadeE, ArcadeT, ArcadeW,
  EntityFlag, EntityKind, GEM_STRIDE, GEM_T, GEM_TEAM_BASE, GemF, GemT, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE, TRAP_STRIDE,
  TRAP_TABLE, TRAP_WORLD_MAX, TrapF, World, cooldownIdx, restoreState, snapshotState,
} from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { SUPER_BULLET } from '../ability-info';
import { StatusId, SUPER_MAG_SCALE } from '../status';
import { assistantOf } from './assist-phase';
import { chargedWeather, skipIntro } from './round-testkit';
import { isStunned } from './stun';
import { kindOf } from './terrain';

const ICE_DELTA = ABILITIES_B.find((d) => d.id === 'ice-blast')?.speedDelta ?? 0;
/** Over-time and wound statuses: the only things that may hurt a hero on the bench. */
const BENCH_HURTS: readonly number[] = [StatusId.wound, StatusId.burning, StatusId.venom, StatusId.bleed, StatusId.static];
/** Upper bounds, far above any real move, on how long a thing may last (game ticks). */
const MAX_OBJECT_AGE = 1500;
const MAX_STATUS_TICKS = 2000;
const REPLAY_TICKS = 40;
const BUTTONS = [
  Cmd.primary, Cmd.primary, Cmd.primary, Cmd.secondary, Cmd.secondary, Cmd.secondary, Cmd.trap, Cmd.trap, Cmd.dash, Cmd.guard,
  Cmd.guard, Cmd.super, Cmd.super, Cmd.weather, Cmd.charge, Cmd.run, Cmd.elemental, Cmd.cleanse, Cmd.assist, Cmd.assist,
  Cmd.swap1, Cmd.swap2, Cmd.primary | Cmd.secondary,
] as const;

export interface FightResult {
  /** The first failure of each rule, with the tick it showed on. */
  readonly broken: Map<string, string>;
  readonly ticks: number;
  readonly heroes: readonly string[];
  /** How often the rare cases happened, to show the fights reach them. */
  readonly seen: { tags: number; knockouts: number; assists: number; supers: number; resets: number; gems: number; replays: number };
}

type RosterEntry = MatchSetup['p1'][number];

/** Fight `i`'s setup: team size 2 or 3, heroes dealt from the released list so every hero turns up. */
export function fightSetup(i: number): MatchSetup {
  const rng = seedSfc32(i, 'team-fight-setup');
  const size = 2 + (i % 2);
  const deck = ASSIST_TABLE.map((r) => r.hero);
  const roster = (first: number): RosterEntry[] => Array.from({ length: size }, (_, k) => ({
    character: characterId(deck[(first + k * 7) % deck.length] ?? 'fiara'), xp: rng.int(3000),
    lifePm: 80 + rng.int(rng.chance(0.3) ? 920 : 200), assist: rng.int(3) as 0 | 1 | 2,
  }));
  return {
    simVersion: 1, seed: 5000 + i, chapter: rng.pick([1, 2, 3] as const), difficulty: 1,
    flags: {
      ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true, withOverTime: true, withWeather: true, yAssist: true,
      withCrowdControl: rng.chance(0.5),
    },
    p1: roster(i * 5), p2: roster(i * 5 + 11),
  };
}

/** Walks at the foe (now and then away, or along the walls) and taps random buttons. */
export function player(rng: Sfc32, team: number): (w: SimWorld) => number {
  let held = 0;
  let walk = 0;
  let left = 0;
  return (w) => {
    if (left-- <= 0) {
      left = 1 + rng.int(7);
      held = rng.chance(0.8) ? rng.pick(BUTTONS) : 0;
      const me = controlledId(w, team);
      const foe = controlledId(w, 1 - team);
      if (me >= 0 && foe >= 0 && rng.chance(0.7)) {
        const dx = (w.state.x[foe] ?? 0) - (w.state.x[me] ?? 0);
        const dy = (w.state.y[foe] ?? 0) - (w.state.y[me] ?? 0);
        walk = (Math.abs(dx) > 70 ? (dx > 0 ? Cmd.right : Cmd.left) : 0) | (Math.abs(dy) > 30 ? (dy > 0 ? Cmd.down : Cmd.up) : 0);
      } else {
        walk = (rng.chance(0.3) ? Cmd.left : rng.chance(0.4) ? Cmd.right : 0) | (rng.chance(0.3) ? Cmd.up : rng.chance(0.4) ? Cmd.down : 0);
      }
    }
    // A button is let go for the last tick of a hold, so the next hold is a new press.
    return walk | (left > 0 ? held : 0);
  };
}

/** `player`, pressing Run, tag, traps and supers far more often, and Run again and again while its hero is stunned. */
export function runner(rng: Sfc32, team: number): (w: SimWorld) => number {
  const base = player(rng, team);
  let extra = 0;
  let left = 0;
  return (w) => {
    const me = controlledId(w, team);
    if (left-- <= 0) {
      left = 1 + rng.int(6);
      extra = rng.chance(0.45) ? rng.pick([Cmd.run, Cmd.run, Cmd.run, Cmd.trap, Cmd.trap, Cmd.super, Cmd.swap1, Cmd.cleanse]) : 0;
    }
    const breaking = me >= 0 && isStunned(w.state, me) && rng.chance(0.25);
    return base(w) | (left > 0 ? extra : 0) | (breaking ? Cmd.run : 0);
  };
}

/** State edits between ticks: meter, weather charge, and a fighter put on an untaken gem of its element. */
export function nudge(w: SimWorld, rng: Sfc32): void {
  const s = w.state;
  const team = rng.int(2);
  if (rng.chance(0.004)) s.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.meter] = METER_MAX;
  if (rng.chance(0.004)) chargedWeather(w);
  const id = controlledId(w, team);
  if (id < 0 || !rng.chance(0.006)) return;
  const i = rng.int(3);
  const b = i * GEM_STRIDE;
  const gx = s.gems[b + GemF.x] ?? 0;
  if (gx === 0 || (s.gems[b + GemF.taken] ?? 0) !== 0) return;
  const a = w.arena;
  s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = kindOf(s, id);
  s.x[id] = Math.min(Math.max(gx - (s.w[id] ?? 0) / 2, a.x), a.x + a.w - (s.w[id] ?? 0));
  s.y[id] = Math.min(Math.max((s.gems[b + GemF.y] ?? 0) - (s.h[id] ?? 0) / 2, a.y), a.y + a.h - (s.h[id] ?? 0));
}

interface Before {
  readonly flags: Int32Array;
  readonly hp: Float64Array;
  readonly kind: Int32Array;
  readonly spawn: Int32Array;
  readonly def: Int32Array;
  readonly cooldowns: Int32Array;
  readonly status: Int32Array;
  readonly assistants: readonly number[];
  readonly round: number;
}

const capture = (w: SimWorld): Before => {
  const s = w.state;
  return {
    flags: s.flags.slice(), hp: s.hp.slice(), kind: s.kind.slice(), spawn: s.spawnTick.slice(), def: s.defId.slice(),
    cooldowns: s.abil.slice(), status: s.status.slice(), assistants: [assistantOf(s, 0), assistantOf(s, 1)],
    round: s.arcade[ARCADE_WORLD_BASE + ArcadeW.round] ?? 0,
  };
};

/** The speed a hero's running statuses add to its base speed. */
function statusSpeed(w: SimWorld, id: number): number {
  const st = w.state.status;
  let d = 0;
  for (let slot = 0; slot < STATUS_SLOTS; slot++) {
    const b = (id * STATUS_SLOTS + slot) * STATUS_STRIDE;
    const sid = st[b] ?? 0;
    if (sid === StatusId.iceBlast) d += ICE_DELTA;
    else if (sid >= StatusId.superSpeed && sid <= StatusId.superSlow) d += (st[b + 4] ?? 0) / SUPER_MAG_SCALE;
    else if (sid !== StatusId.none && sid < StatusId.superSpeed) d += st[b + 4] ?? 0;
  }
  return d;
}

type Fail = (rule: string, detail: string) => void;

/** A template string that takes numbers as they are. */
const say = (parts: TemplateStringsArray, ...values: unknown[]): string => String.raw(parts, ...values);

/** Rules that hold on any tick, read from the state alone. */
function checkState(w: SimWorld, boxes: readonly (readonly [number, number])[], fail: Fail): void {
  const s = w.state;
  const g = now(s);
  const a = w.arena;
  const up = [0, 0];
  const living = [0, 0];
  for (let id = 0; id < MAX_ENTITIES; id++) {
    const f = s.flags[id] ?? 0;
    if ((f & EntityFlag.alive) === 0) continue;
    const kind = s.kind[id];
    if (kind !== EntityKind.character) {
      if (g - (s.spawnTick[id] ?? 0) > MAX_OBJECT_AGE) fail('object outlives its limit', say`entity ${id} kind ${kind} def ${s.defId[id]}`);
      if (kind === EntityKind.melee && (s.expireTick[id] ?? 0) < g - 1) fail('swing outlives its end', say`entity ${id} def ${s.defId[id]}`);
      continue;
    }
    const team = s.team[id] ?? 0;
    const dead = (f & EntityFlag.dead) !== 0;
    const benched = (f & EntityFlag.benched) !== 0;
    if (!dead) living[team] = (living[team] ?? 0) + 1;
    if (!benched) up[team] = (up[team] ?? 0) + 1;
    const want = (s.baseSpeed[id] ?? 0) + statusSpeed(w, id);
    if (!(Math.abs((s.speed[id] ?? 0) - want) < 1e-9)) {
      fail('speed is base plus running statuses', say`hero ${id}: speed ${s.speed[id]} want ${want}`);
    }
    let fades = 0;
    for (let slot = 0; slot < STATUS_SLOTS; slot++) {
      const b = (id * STATUS_SLOTS + slot) * STATUS_STRIDE;
      if ((s.status[b] ?? 0) === 0) continue;
      if (s.status[b] === StatusId.translucent) fades++;
      if ((s.status[b + 3] ?? 0) - g > MAX_STATUS_TICKS) fail('status outlives its limit', say`hero ${id} status ${s.status[b]}`);
    }
    // Also a knocked-out or benched hero: its last swing may still be out, and nothing else may hold it.
    if ((f & EntityFlag.frozen) !== 0) {
      let swing = false;
      for (let e = 0; e < MAX_ENTITIES; e++) {
        swing ||= ((s.flags[e] ?? 0) & EntityFlag.alive) !== 0 && s.kind[e] === EntityKind.melee && s.owner[e] === id;
      }
      if (!swing) fail('held only by its own swing', say`hero ${id} frozen with no swing`);
    }
    if (dead) {
      if (s.w[id] !== 0 || s.h[id] !== 0) fail('knocked-out hero keeps a body', say`hero ${id}`);
      continue;
    }
    if (((f & EntityFlag.translucent) !== 0) !== fades > 0) fail('faded exactly while a Fade runs', say`hero ${id}: ${fades} fades, flags ${f}`);
    const grown = (s.gems[GEM_TEAM_BASE + team * GEM_T + GemT.grown] ?? 0) === id + 1;
    const [bw, bh] = boxes[id] ?? [0, 0];
    if (!grown && !(Math.abs((s.w[id] ?? 0) - bw) < 1e-6 && Math.abs((s.h[id] ?? 0) - bh) < 1e-6)) {
      fail('size is the hero size', say`hero ${id}: ${s.w[id]}x${s.h[id]} want ${bw}x${bh}`);
    }
    if (!benched || assistantOf(s, team) === id) {
      const x = s.x[id] ?? 0;
      const y = s.y[id] ?? 0;
      if (x < a.x - 1e-9 || y < a.y - 1e-9 || x + (s.w[id] ?? 0) > a.x + a.w + 1e-9 || y + (s.h[id] ?? 0) > a.y + a.h + 1e-9) {
        fail('fighter in play is inside the arena', say`hero ${id} at ${x},${y} benched ${benched}`);
      }
    }
  }
  for (let team = 0; team < 2; team++) {
    if ((up[team] ?? 0) !== ((living[team] ?? 0) > 0 ? 1 : 0)) fail('one hero on the field', say`team ${team}: ${up[team]} of ${living[team]}`);
  }
  for (let k = 0; k < TRAP_WORLD_MAX; k++) {
    const b = ARCADE_WORLD_BASE + TRAP_TABLE + k * TRAP_STRIDE;
    // A trap past its end waits in the table outside the fight (stepTraps); the round reset then drops it.
    if ((s.arcade[b + TrapF.kind] ?? 0) === 0 || !inFight(s)) continue;
    if ((s.arcade[b + TrapF.endAt] ?? 0) < g - 1 || (s.arcade[b + TrapF.endAt] ?? 0) - g > MAX_STATUS_TICKS) {
      fail('trap outlives its limit', say`slot ${k} ends ${s.arcade[b + TrapF.endAt]} now ${g}`);
    }
  }
}

/** Rules about one tick's change: the bench and the knocked out take no hit, lose no health and cast nothing. */
function checkTick(w: SimWorld, p: Before, events: readonly SimEvent[], fail: Fail): void {
  const s = w.state;
  // An assist can be called and hit off the screen within one tick.
  const helped = events.flatMap((e) => (e.kind === SimEventKind.assistCalled || e.kind === SimEventKind.assistEnded ? [e['assistant']] : []));
  const onBench = (id: number): boolean => {
    const team = s.team[id] ?? 0;
    return ((p.flags[id] ?? 0) & EntityFlag.benched) !== 0 && ((s.flags[id] ?? 0) & EntityFlag.benched) !== 0 &&
      p.assistants[team] !== id && assistantOf(s, team) !== id && !helped.includes(id);
  };
  for (const e of events) {
    if (e.kind !== SimEventKind.hitConfirmed && e.kind !== SimEventKind.guarded && e.kind !== SimEventKind.parried) continue;
    const target = e['target'];
    if (target !== undefined && onBench(target)) fail('no hit on a benched hero', say`event ${e.kind} on hero ${target}`);
  }
  for (let id = 0; id < MAX_ENTITIES; id++) {
    const alive = ((s.flags[id] ?? 0) & EntityFlag.alive) !== 0;
    if (!alive) continue;
    if (s.kind[id] === EntityKind.character) {
      if (!onBench(id)) continue;
      let hurt = false;
      for (let slot = 0; slot < STATUS_SLOTS; slot++) hurt ||= BENCH_HURTS.includes(p.status[(id * STATUS_SLOTS + slot) * STATUS_STRIDE] ?? 0);
      if (!hurt && (s.hp[id] ?? 0) < (p.hp[id] ?? 0)) fail('bench health never drops by itself', say`hero ${id}: ${p.hp[id]} to ${s.hp[id]}`);
      for (let k = 0; k < 4; k++) {
        if (s.abil[cooldownIdx(id, k)] !== p.cooldowns[cooldownIdx(id, k)]) fail('benched hero casts nothing', say`hero ${id} slot ${k}`);
      }
      continue;
    }
    const fresh = ((p.flags[id] ?? 0) & EntityFlag.alive) === 0 || p.kind[id] !== s.kind[id] || p.spawn[id] !== s.spawnTick[id] || p.def[id] !== s.defId[id];
    // Gem shards and Hailstorm icicles carry the super mark: they are not casts of the hero who owns them.
    if (fresh && onBench(s.owner[id] ?? 0) && !(s.kind[id] === EntityKind.projectile && s.hitMask[id] === SUPER_BULLET)) {
      fail('benched hero casts nothing', say`new entity ${id} def ${s.defId[id]} of hero ${s.owner[id]}`);
    }
  }
}

/** What a new round must have cleared. */
function checkReset(w: SimWorld, boxes: readonly (readonly [number, number])[], fail: Fail): void {
  const s = w.state;
  const left = (what: string, bad: boolean): void => { if (bad) fail('a new round starts clean', what); };
  left('status slots', s.status.some((v) => v !== 0));
  left('cooldowns or counts', s.abil.some((v) => v !== 0));
  left('per-hero timers', s.arcade.subarray(0, ARCADE_E * MAX_ENTITIES).some((v) => v !== 0));
  for (let k = 0; k < TRAP_WORLD_MAX * TRAP_STRIDE; k++) left('traps', s.arcade[ARCADE_WORLD_BASE + TRAP_TABLE + k] !== 0);
  for (let team = 0; team < 2; team++) {
    const b = ARCADE_TEAM_BASE + team * ARCADE_T;
    for (const f of [ArcadeT.comboHits, ArcadeT.superState, ArcadeT.supportReadyAt, ArcadeT.weatherCharge]) left(say`team field ${f}`, s.arcade[b + f] !== 0);
    for (let f = 0; f < ASSIST_T; f++) left('assist', (s.assist[ASSIST_TEAM_BASE + team * ASSIST_T + f] ?? 0) !== 0);
    left('gem power', s.gems[GEM_TEAM_BASE + team * GEM_T + GemT.active] !== 0 || s.gems[GEM_TEAM_BASE + team * GEM_T + GemT.grown] !== 0);
  }
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (((s.flags[id] ?? 0) & EntityFlag.alive) === 0) continue;
    if (s.kind[id] !== EntityKind.character) { left(say`entity ${id} kind ${s.kind[id]}`, true); continue; }
    left(say`hero ${id} flags ${s.flags[id]}`, ((s.flags[id] ?? 0) & ~EntityFlag.benched) !== EntityFlag.alive);
    left(say`hero ${id} speed`, s.speed[id] !== s.baseSpeed[id]);
    left(say`hero ${id} size`, s.w[id] !== boxes[id]?.[0] || s.h[id] !== boxes[id]?.[1]);
  }
}

/**
 * The shared rules of sim-property-checks.ts. A Spike trap adds one juggle past the cap (trap.ts) and a Super's hits pass
 * the plain combo length, so both counters are clamped while those rules run; `superIn` keeps the plain combo cap.
 */
function sharedRules(w: SimWorld, prevTick: number, events: readonly SimEvent[], wasFrozen: boolean, superIn: boolean[], fail: Fail): void {
  const a = w.state.arcade;
  const kept = new Map<number, number>();
  const clamp = (at: number, max: number): boolean => {
    const v = a[at] ?? 0;
    if (v <= max) return false;
    kept.set(at, v);
    a[at] = max;
    return true;
  };
  for (let id = 0; id < MAX_ENTITIES; id++) clamp(id * ARCADE_E + ArcadeE.juggle, JUGGLE_LIMIT);
  for (let team = 0; team < 2; team++) {
    const b = ARCADE_TEAM_BASE + team * ARCADE_T;
    const started = events.some((e) => e.kind === SimEventKind.superStarted && w.state.team[e['caster'] ?? 0] === team);
    superIn[team] = started || (a[b + ArcadeT.superState] ?? 0) !== 0 || ((superIn[team] ?? false) && (a[b + ArcadeT.comboHits] ?? 0) > 0);
    const hits = a[b + ArcadeT.comboHits] ?? 0;
    if (clamp(b + ArcadeT.comboHits, JUGGLE_LIMIT + 2) && !superIn[team]) fail('a combo without a Super stays short', say`team ${team}: ${hits} hits`);
  }
  try {
    checkInvariants(w, prevTick, events, wasFrozen);
  } catch (e) {
    const msg = (e as Error).message;
    fail(say`shared invariant: ${msg.replace(/[0-9.]+/g, 'N')}`, msg);
  }
  for (const [at, v] of kept) a[at] = v;
}

/** What a caller may change: the setup, the two players, whether the state is nudged, and one more check after every tick. */
export interface FightOptions {
  readonly setup?: MatchSetup;
  readonly players?: readonly [(w: SimWorld) => number, (w: SimWorld) => number];
  readonly noNudge?: boolean;
  readonly check?: (w: SimWorld, events: readonly SimEvent[], tick: number, fail: Fail) => void;
}

/**
 * Plays fight `i` for at most `maxTicks`. After a tag, knockout, assist call or super (at most once per REPLAY_TICKS) the
 * state is snapshot, restored into a fresh world and stepped with the same commands: both must end on the same hash.
 */
export function playFight(i: number, maxTicks: number, o: FightOptions = {}): FightResult {
  const setup = o.setup ?? fightSetup(i);
  const w = skipIntro(createMatch(setup));
  const s = w.state;
  const boxes = Array.from({ length: MAX_ENTITIES }, (_, id) => [s.w[id] ?? 0, s.h[id] ?? 0] as const);
  const inputs = o.players ?? [player(seedSfc32(i, 'team-fight-p1'), 0), player(seedSfc32(i, 'team-fight-p2'), 1)];
  const edits = seedSfc32(i, 'team-fight-edits');
  const broken = new Map<string, string>();
  const seen = { tags: 0, knockouts: 0, assists: 0, supers: 0, resets: 0, gems: 0, replays: 0 };
  const superIn = [false, false];
  let replay: { at: number; world: SimWorld; cmds: [number, number][] } | undefined;
  let t = 0;
  for (; t < maxTicks; t++) {
    if (replay === undefined && o.noNudge !== true) nudge(w, edits);
    const cmds: [number, number] = [inputs[0](w), inputs[1](w)];
    const before = capture(w);
    const wasFrozen = (s.world[World.tick] ?? 0) < (s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] ?? 0);
    const tick = s.world[World.tick] ?? 0;
    const events = step(w, cmds);
    const fail: Fail = (rule, detail) => { if (!broken.has(rule)) broken.set(rule, say`fight ${i} tick ${t}: ${detail}`); };
    sharedRules(w, tick, events, wasFrozen, superIn, fail);
    checkState(w, boxes, fail);
    if ((s.arcade[ARCADE_WORLD_BASE + ArcadeW.round] ?? 0) !== before.round) {
      seen.resets++;
      checkReset(w, boxes, fail);
    } else checkTick(w, before, events, fail);
    for (const e of events) {
      if (e.kind === SimEventKind.swapped) seen.tags++;
      if (e.kind === SimEventKind.died) seen.knockouts++;
      if (e.kind === SimEventKind.assistCalled) seen.assists++;
      if (e.kind === SimEventKind.superStarted) seen.supers++;
      if (e.kind === SimEventKind.gemTaken) seen.gems++;
    }
    o.check?.(w, events, t, fail);
    if (replay !== undefined) {
      replay.cmds.push(cmds);
      if (replay.cmds.length === REPLAY_TICKS) {
        for (const c of replay.cmds) step(replay.world, c);
        if (hash(replay.world.state) !== hash(s)) fail('a restored snapshot replays to the same hash', say`snapshot after tick ${replay.at}`);
        seen.replays++;
        replay = undefined;
      }
    } else if (events.some((e) => e.kind === SimEventKind.swapped || e.kind === SimEventKind.died || e.kind === SimEventKind.assistCalled || e.kind === SimEventKind.superStarted)) {
      const fresh = createMatch(setup);
      restoreState(fresh.state, snapshotState(s));
      replay = { at: t, world: fresh, cmds: [] };
    }
    if (events.some((e) => e.kind === SimEventKind.matchEnded)) break;
  }
  const heroes = [...setup.p1, ...setup.p2].map((r) => String(r.character));
  return { broken, ticks: t, heroes, seen };
}
