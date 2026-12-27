// One scripted lock attempt: team 0 repeats a short command loop against a team 1 escape policy under the live
// Arcade rules, and the run records the longest stretch team 1's controlled hero had no free tick (stun, block
// stun or team 0's Super freeze), the life it lost in it, and the longest stretch team 0's hero could not be hurt.
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_E, ArcadeE, ArcadeT, ArcadeW, ARCADE_WORLD_BASE, EntityFlag, EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { ARCADE_ARENA_WIDTH, HitStopCause, METER_MAX, RoundPhase } from '../../src/core/data/arcade';
import { ASSIST_ENABLED } from '../../src/core/data/arcade-assist';
import { MAGIC_ENABLED, MAGIC_MAX } from '../../src/core/data/arcade-magic';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS, type SimFlags } from '../../src/core/flags';
import { SIM_VERSION } from '../../src/core/index';
import { clockHeld, now } from '../../src/core/sim/clock';
import { Cmd } from '../../src/core/sim/commands';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { isInvulnerable, isReady } from '../../src/core/sim/systems/arcade/stun';
import { controlledId } from '../../src/core/sim/systems/movement';
import type { SimWorld } from '../../src/core/sim/world';

/** One attacker move: the command bits of each of its ticks. `toward`/`away` are filled in per tick. */
const TOWARD = 1 << 29;
const AWAY = 1 << 30;
export const MOVES = {
  a: [Cmd.primary],
  b: [Cmd.secondary],
  /** Swing, then a fresh Guard press: the guard feint / cast abort. */
  af: [Cmd.primary, 0, Cmd.guard],
  bf: [Cmd.secondary, 0, Cmd.guard],
  trap: [Cmd.trap],
  dash: [Cmd.dash | TOWARD],
  back: [Cmd.dash | AWAY],
  elem: [Cmd.elemental],
  cleanse: [Cmd.cleanse],
  super: [Cmd.super],
  charge: [Cmd.charge],
  weather: [Cmd.weather],
  run: Array<number>(12).fill(Cmd.run | AWAY),
  wait: Array<number>(12).fill(0),
  tag: [Cmd.swap1],
  tick: [0],
  assist: [Cmd.assist],
} as const satisfies Record<string, readonly number[]>;
export type Move = keyof typeof MOVES;

export const VICTIMS = ['passive', 'block', 'parry', 'wake', 'wakeDash', 'dash', 'run', 'runTap', 'super', 'mash', 'tag'] as const;
export type Victim = (typeof VICTIMS)[number];

export interface LockSetup {
  readonly team0: readonly string[];
  readonly team1: readonly string[];
  readonly where: 'wall' | 'mid';
  readonly loop: readonly Move[];
  /** Ticks between moves: after the attacker is ready again, or between presses when `mash`. */
  readonly delay: number;
  /** Press the next move without waiting for the attacker to be ready (reaches the cancel windows). */
  readonly mash: boolean;
  readonly victim: Victim;
  readonly ticks?: number;
  readonly assist?: 0 | 1 | 2;
  readonly seed?: number;
  /** Meter and magic both teams start with (default full). */
  readonly meter?: number;
  readonly victimMeter?: number;
  /** Sim flags on top of the live ones, to try a dark rule. */
  readonly simFlags?: Partial<SimFlags>;
  /** Replay: team 0's command on tick t, instead of the closed loop. */
  readonly script?: readonly number[];
  /** Replay: team 1's command on tick t, instead of its policy. */
  readonly answer?: (t: number) => number;
}

export interface LockResult {
  /** Longest run of 50 Hz ticks (hit-stop and freezes included) with no free tick for the victim. */
  lockWall: number;
  /** The same run in game ticks (timers only). */
  lockGame: number;
  /** Most life, in percent of the hit hero's max life, lost inside one such run. */
  lockDamagePct: number;
  /** Longest run of ticks the attacker's controlled hero could not be hurt. */
  safeWall: number;
  safeGame: number;
  /** Tick the longest lock started. */
  lockStart: number;
}

const DEFAULT_TICKS = 800;

function createLockMatch(c: LockSetup): SimWorld {
  const assist = ASSIST_ENABLED && (c.team0.length > 1 || c.team1.length > 1);
  const roster = (team: readonly string[]) => team.map((slug) => ({ character: characterId(slug), xp: 0, ...(assist ? { assist: c.assist ?? 0 } : {}) }));
  // The live flags of src/game/app/arcade-setup.ts.
  const flags = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: MAGIC_ENABLED, withOverTime: true, withWeather: true, ...(assist ? { yAssist: true } : {}), ...c.simFlags };
  return createMatch({ simVersion: SIM_VERSION, seed: c.seed ?? 7, flags, chapter: 1, difficulty: 1, p1: roster(c.team0), p2: roster(c.team1) });
}

const arc = (w: SimWorld, id: number, f: number): number => w.state.arcade[id * ARCADE_E + f] ?? 0;

/** Places every character at the start spot of its team, and gives both teams the best case: full meter and magic. */
function place(w: SimWorld, c: LockSetup): void {
  const { where } = c;
  const s = w.state;
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (((s.flags[id] ?? 0) & EntityFlag.alive) === 0 || s.kind[id] !== EntityKind.character) continue;
    const width = s.w[id] ?? 0;
    const victimX = where === 'wall' ? ARCADE_ARENA_WIDTH - width : ARCADE_ARENA_WIDTH / 2;
    const x = s.team[id] === 1 ? victimX : victimX - width - 8;
    s.x[id] = x;
    s.px[id] = x;
  }
  for (let team = 0; team < 2; team++) {
    const b = ARCADE_TEAM_BASE + team * ARCADE_T;
    s.arcade[b + ArcadeT.meter] = (team === 0 ? c.meter : c.victimMeter) ?? METER_MAX;
    if (MAGIC_ENABLED) s.arcade[b + ArcadeT.magic] = MAGIC_MAX;
  }
}

/** Direction bits from `from` to `to`; empty when they already overlap on that axis. */
function toward(w: SimWorld, from: number, to: number): number {
  const s = w.state;
  const dx = (s.x[to] ?? 0) - (s.x[from] ?? 0);
  const dy = (s.y[to] ?? 0) - (s.y[from] ?? 0);
  return (dx > (s.w[from] ?? 0) ? Cmd.right : dx < -(s.w[to] ?? 0) ? Cmd.left : 0) | (dy > 12 ? Cmd.down : dy < -12 ? Cmd.up : 0);
}
const awayX = (w: SimWorld, from: number, other: number): number => ((w.state.x[from] ?? 0) <= (w.state.x[other] ?? 0) ? Cmd.left : Cmd.right);

function attacker(c: LockSetup): (w: SimWorld, me: number, foe: number) => number {
  let at = 0;
  let frame = -1;
  let waited = 0;
  let pause = 0;
  return (w, me, foe) => {
    const walk = toward(w, me, foe);
    const frames: readonly number[] = MOVES[c.loop[at % c.loop.length] ?? 'wait'];
    if (frame < 0) {
      if (!c.mash && !isReady(w.state, me) && waited < 90) {
        waited++;
        return walk;
      }
      if (pause < c.delay) {
        pause++;
        return walk;
      }
      frame = 0;
    }
    if (frame >= frames.length) {
      // Two ticks without the button, so the next press is a fresh edge.
      if (++frame >= frames.length + 2) {
        at++;
        frame = -1;
        waited = 0;
        pause = 0;
      }
      return walk;
    }
    const bits = frames[frame++] ?? 0;
    if (bits & AWAY) return (bits & ~AWAY) | awayX(w, me, foe);
    if (bits & TOWARD) return (bits & ~TOWARD) | (walk === 0 ? Cmd.right : walk);
    return bits | walk;
  };
}

/** The escape policy of team 1: what it presses on this tick. Anything pressed while it has no free tick is ignored by the sim. */
function escape(v: Victim, w: SimWorld, me: number, foe: number, t: number): number {
  const g = now(w.state);
  const busy = arc(w, me, ArcadeE.stunUntil) > g + 1 || arc(w, me, ArcadeE.blockUntil) > g + 1;
  const tap = t % 2 === 0;
  const flee = awayX(w, me, foe);
  // Against a wall, "away" is past the foe: the dash goes through (its invulnerable ticks allow it).
  const x = w.state.x[me] ?? 0;
  const cornered = flee === Cmd.right ? x >= ARCADE_ARENA_WIDTH - (w.state.w[me] ?? 0) - 40 : x <= 40;
  const out = cornered ? flee ^ (Cmd.left | Cmd.right) : flee;
  switch (v) {
    case 'passive': return 0;
    case 'block': return Cmd.guard;
    case 'parry': return t % 10 < 4 ? Cmd.guard : 0;
    case 'wake': return busy ? 0 : Cmd.guard;
    case 'wakeDash': return busy ? 0 : tap ? Cmd.dash | out : out;
    case 'dash': return tap ? Cmd.dash | out : out;
    case 'run': return Cmd.run | out;
    // Saves Run for a stun and taps it alone there, a fresh press every second tick (flag experimentalRunStunBreak).
    case 'runTap': return tap && arc(w, me, ArcadeE.stunUntil) > g ? Cmd.run : 0;
    case 'super': return busy ? 0 : tap ? Cmd.super : Cmd.guard;
    case 'mash': return t % 6 === 0 ? Cmd.primary : t % 6 === 3 ? Cmd.secondary : t % 6 === 5 ? Cmd.cleanse : 0;
    case 'tag': return busy ? 0 : tap ? Cmd.swap1 : Cmd.guard;
  }
}

/** Runs one attempt. `onTick` sees every tick, for traces. */
export function runLock(c: LockSetup, onTick?: (w: SimWorld, t: number, cmds: readonly [number, number], locked: boolean, safe: boolean) => void): LockResult {
  const w = createLockMatch(c);
  const s = w.state;
  for (let i = 0; i < 400 && (s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] ?? 0) !== RoundPhase.fight; i++) step(w, [0, 0]);
  place(w, c);
  const press = attacker(c);
  const out: LockResult = { lockWall: 0, lockGame: 0, lockDamagePct: 0, safeWall: 0, safeGame: 0, lockStart: 0 };
  let lockWall = 0;
  let lockGame = 0;
  let lost = 0;
  let safeWall = 0;
  let safeGame = 0;
  const hp = new Int32Array(MAX_ENTITIES);
  for (let t = 0; t < (c.ticks ?? DEFAULT_TICKS); t++) {
    const a = controlledId(w, 0);
    const v = controlledId(w, 1);
    if (a < 0 || v < 0 || (s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] ?? 0) !== RoundPhase.fight) break;
    const cmds: [number, number] = [c.script ? (c.script[t] ?? 0) : press(w, a, v), c.answer ? c.answer(t) : escape(c.victim, w, v, a, t)];
    for (let id = 0; id < MAX_ENTITIES; id++) hp[id] = s.hp[id] ?? 0;
    const g0 = now(s);
    step(w, cmds);
    const g = now(s);
    const vic = controlledId(w, 1);
    const att = controlledId(w, 0);
    if (vic < 0 || att < 0) break;
    // Only a Super freeze of the attacker counts: the victim's own Super is its own choice.
    const superFreeze = clockHeld(s) && (s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeKind] ?? 0) === HitStopCause.super &&
      (s.arcade[ARCADE_TEAM_BASE + ARCADE_T + ArcadeT.superState] ?? 0) === 0;
    const locked = arc(w, vic, ArcadeE.stunUntil) > g || arc(w, vic, ArcadeE.blockUntil) > g || superFreeze;
    const safe = isInvulnerable(s, att) || ((s.flags[att] ?? 0) & EntityFlag.translucent) !== 0 || superFreeze;
    if (locked) {
      lockWall++;
      lockGame += g - g0;
      lost += Math.max(0, (hp[vic] ?? 0) - (s.hp[vic] ?? 0)) / (s.maxHp[vic] ?? 1);
      if (lockWall > out.lockWall) {
        out.lockWall = lockWall;
        out.lockGame = lockGame;
        out.lockStart = t - lockWall + 1;
      }
      out.lockDamagePct = Math.max(out.lockDamagePct, Math.round(lost * 100));
    } else {
      lockWall = lockGame = lost = 0;
    }
    if (safe) {
      safeWall++;
      safeGame += g - g0;
      out.safeWall = Math.max(out.safeWall, safeWall);
      out.safeGame = Math.max(out.safeGame, safeGame);
    } else {
      safeWall = safeGame = 0;
    }
    onTick?.(w, t, cmds, locked, safe);
  }
  return out;
}
