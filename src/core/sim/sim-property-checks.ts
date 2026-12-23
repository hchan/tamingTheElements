import { superJumpCooldownTicks } from '../data/arcade-super-jump';
import {
  ARCADE_E,
  ARCADE_T,
  ARCADE_TEAM_BASE,
  ARCADE_WORLD_BASE,
  ArcadeE,
  ArcadeT,
  ArcadeW,
  EntityFlag,
  EntityKind,
  MAX_ENTITIES,
  STATUS_SLOTS,
  STATUS_STRIDE,
  TEAM_COUNT,
  TEAM_STRIDE,
  TeamField,
  World,
  cooldownIdx,
  countIdx,
} from './state';
import { ABILITY_DEFS, SUPER_BULLET } from './systems/projectile';
import { abilitySlot } from './systems/ability-info';
import { isArcade, isFrozen, now } from './clock';
import {
  SUPER_COMBO_STUN_CAP_TICKS,
  DASH_COOLDOWN_TICKS,
  DASH_TICKS, ROLL_COOLDOWN_TICKS,
  HitStopCause,
  JUGGLE_LIMIT,
  KO_HIT_STOP_TICKS,
  METER_BAR,
  METER_MAX,
  ROUNDS_TO_WIN,
  ROUND_TIMER_TICKS,
  RoundPhase,
  SUPER_FREEZE_TICKS,
  WEATHER_COOLDOWN_TICKS,
  WEATHER_TICKS,
  APOCALYPSE_USED_FLAG,
  arcadePlayfield,
} from '../data/arcade';
import { CHORD_FLAG, PRESS_BITS } from './systems/arcade/buffer';
import { SUPER_DEF } from './systems/arcade/hit';
import { castDir } from './systems/arcade/aim';
import { facingFor } from './systems/movement';
import { DIR8_X, DIR8_Y } from '../math/dir8';
import { SimEventKind, type SimEvent } from './events';
import type { SimWorld } from './world';

export const EVENT_BOUND = 64;
export const CAPTURE_DEF_INDEX = ABILITY_DEFS.findIndex((d) => d.id === 'capture');

export function aliveCount(w: SimWorld): number {
  let n = 0;
  for (let i = 0; i < MAX_ENTITIES; i++)
    if (((w.state.flags[i] ?? 0) & EntityFlag.alive) !== 0) n++;
  return n;
}

/** Cooldown-until values: both teams' swap cooldowns, then every character's four ability slots. */
export function cooldowns(w: SimWorld): number[] {
  const out: number[] = [];
  for (let t = 0; t < TEAM_COUNT; t++)
    out.push(w.state.teams[t * TEAM_STRIDE + TeamField.swapCooldownUntil] ?? 0);
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if (
      w.state.kind[i] !== EntityKind.character ||
      ((w.state.flags[i] ?? 0) & EntityFlag.alive) === 0
    )
      continue;
    for (let k = 0; k < 4; k++) out.push(w.state.abil[cooldownIdx(i, k)] ?? 0);
  }
  return out;
}

/** Checks every per-step invariant; throws with a description on the first violation. */
export function checkInvariants(
  w: SimWorld,
  prevTick: number,
  events: readonly SimEvent[],
  wasFrozen: boolean,
): void {
  const s = w.state;
  const fail = (msg: string): never => {
    throw new Error(`tick ${String(prevTick + 1)}: ${msg}`);
  };
  if ((s.world[World.tick] ?? 0) !== prevTick + 1) fail('tick did not advance by exactly 1');
  for (const name of [
    'x',
    'y',
    'px',
    'py',
    'vx',
    'vy',
    'w',
    'h',
    'hp',
    'maxHp',
    'speed',
  ] as const) {
    for (let i = 0; i < MAX_ENTITIES; i++) {
      if (!Number.isFinite(s[name][i])) fail(`${name}[${String(i)}] is not finite`);
    }
  }
  if (aliveCount(w) > MAX_ENTITIES) fail('too many entities');
  const a = w.arena;
  for (let i = 0; i < MAX_ENTITIES; i++) {
    const f = s.flags[i] ?? 0;
    if ((f & EntityFlag.alive) === 0) continue;
    if (s.kind[i] === EntityKind.character) {
      const hp = s.hp[i] ?? 0;
      if (hp < 0 || hp > (s.maxHp[i] ?? 0))
        fail(`hp ${String(hp)} out of [0, ${String(s.maxHp[i])}] for ${String(i)}`);
      if ((f & EntityFlag.dead) !== 0 && hp !== 0)
        fail(`dead character ${String(i)} has hp ${String(hp)}`);
      if ((f & EntityFlag.dead) === 0 && hp === 0)
        fail(`character ${String(i)} has hp 0 but is not dead`);
      if ((f & EntityFlag.dead) === 0 && (f & EntityFlag.benched) === 0) {
        const x = s.x[i] ?? 0;
        const y = s.y[i] ?? 0;
        // Both axes are held inside the arena (KNOWN-BUG:bounds-y-typo is harmless in legacy).
        if (x < a.x || x + (s.w[i] ?? 0) > a.x + a.w)
          fail(`character ${String(i)} outside arena in x at ${String(x)}`);
        if (y < a.y || y + (s.h[i] ?? 0) > a.y + a.h)
          fail(`character ${String(i)} outside arena in y at ${String(y)}`);
      }
    }
    for (let k = 0; k < STATUS_SLOTS; k++) {
      const b = (i * STATUS_SLOTS + k) * STATUS_STRIDE;
      // Status deadlines are in game time (`now`, which stops during Arcade hit-stop).
      if ((s.status[b] ?? 0) !== 0 && (s.status[b + 3] ?? 0) <= now(s) - 1)
        fail(`expired status left on ${String(i)}`);
    }
  }
  const live = new Map<number, number>();
  for (let i = 0; i < MAX_ENTITIES; i++) {
    const kind = s.kind[i];
    // Counted entities: bullets, melee casts and the Capture bullet (an effect); Vines effects are not counted.
    const counted =
      kind === EntityKind.projectile ||
      kind === EntityKind.melee ||
      (kind === EntityKind.effect && s.defId[i] === CAPTURE_DEF_INDEX);
    if (!counted || ((s.flags[i] ?? 0) & EntityFlag.alive) === 0) continue;
    // Hailstorm icicles (an Arcade super) never held an active count.
    if (kind === EntityKind.projectile && s.hitMask[i] === SUPER_BULLET) continue;
    // An Arcade parry hands a reflected bullet's count to the parrier (arcade/guard.ts); one without that ability has
    // no count to take, so the bullet flies on uncounted.
    if (abilitySlot(s, s.owner[i] ?? 0, s.defId[i] ?? 0) < 0) continue;
    const key = (s.team[i] ?? 0) * 100 + (s.defId[i] ?? 0);
    live.set(key, (live.get(key) ?? 0) + 1);
  }
  // Active counts live on the characters (legacy abilitiesInfo). A hit releases on the shooter team's current character
  // (KNOWN-BUG:bullet-count-on-active), so a team's sum can only stay above its live entities, never drop below.
  for (let t = 0; t < TEAM_COUNT; t++) {
    for (let d = 0; d < ABILITY_DEFS.length; d++) {
      let n = 0;
      for (let i = 0; i < MAX_ENTITIES; i++) {
        if (
          s.kind[i] !== EntityKind.character ||
          s.team[i] !== t ||
          ((s.flags[i] ?? 0) & EntityFlag.alive) === 0
        )
          continue;
        const slot = abilitySlot(s, i, d);
        if (slot < 0) continue;
        const c = s.abil[countIdx(i, slot)] ?? 0;
        if (c > (ABILITY_DEFS[d]?.maxActive ?? Infinity))
          fail(`active count ${String(c)} > maxActive for ${String(i)} def ${String(d)}`);
        n += c;
      }
      if (ABILITY_DEFS[d]?.kind === 'omni') {
        // KNOWN-BUG:omni-no-cooldown: omni bullets despawn without ever being counted, so the counter only drifts down;
        // an Arcade parry counts a reflected omni bullet on its parrier until it is released.
        if (n > (isArcade(s) ? (live.get(t * 100 + d) ?? 0) : 0))
          fail(`omni active count ${String(n)} > 0 for team ${String(t)} def ${String(d)}`);
      } else if (n < (live.get(t * 100 + d) ?? 0)) {
        fail(`active count ${String(n)} < live entities for team ${String(t)} def ${String(d)}`);
      }
    }
  }
  const seen = new Set<number>();
  let last = -1;
  for (const e of events) {
    if (e.tick !== prevTick) fail(`event tick ${String(e.tick)} != ${String(prevTick)}`);
    if (seen.has(e.seq)) fail(`duplicate event seq ${String(e.seq)}`);
    if (e.seq <= last) fail('event seq not ascending');
    seen.add(e.seq);
    last = e.seq;
  }
  if (events.length > EVENT_BOUND) fail(`${String(events.length)} events in one tick`);
  checkAim(w, fail);
  checkArcade(w, events, wasFrozen, fail);
}

/**
 * 8-way aim (FUN-DESIGN 2.12): character reels stay 4-way and are the x-wins facing of the cast aim (`castDir`, the
 * plain facing in Classic); every bullet flies exactly DIR8 * speed (diagonals +-speed on both axes); only omni fans
 * fly diagonally in Classic.
 */
export function checkAim(w: SimWorld, fail: (m: string) => never): void {
  const s = w.state;
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if (((s.flags[i] ?? 0) & EntityFlag.alive) === 0) continue;
    const dir = s.dir[i] ?? 0;
    if (s.kind[i] === EntityKind.character) {
      const aim = castDir(s, i);
      if ((dir & 1) !== 0 || facingFor(DIR8_X[aim] ?? 0, DIR8_Y[aim] ?? 0, -1) !== dir)
        fail(`character ${String(i)} dir ${String(dir)} aim ${String(aim)}`);
    } else if (s.kind[i] === EntityKind.projectile) {
      const sp = s.speed[i] ?? 0;
      // A homing gem shot (GEMS_ON, Arcade) steers its cross-axis speed, so it may leave the dir8 line.
      if (s.gems.length === 0 && (s.vx[i] !== (DIR8_X[dir] ?? 0) * sp || s.vy[i] !== (DIR8_Y[dir] ?? 0) * sp))
        fail(`bullet ${String(i)} off its dir8`);
      if (!isArcade(s) && (dir & 1) !== 0 && ABILITY_DEFS[s.defId[i] ?? 0]?.kind !== 'omni')
        fail(`Classic diagonal bullet ${String(i)}`);
    }
  }
}

/** Arcade invariants: a frozen step is silent; every hit stops the clock for at most KO_HIT_STOP_TICKS; caps; meter. */
export function checkArcade(
  w: SimWorld,
  events: readonly SimEvent[],
  wasFrozen: boolean,
  fail: (m: string) => never,
): void {
  const s = w.state;
  if (!isArcade(s)) {
    if (events.some((e) => e.kind >= 40)) fail('Arcade event in Classic');
    return;
  }
  if (wasFrozen && events.length > 0) fail('events while frozen');
  // Playfield insets: no character, in play or benched, is ever outside the Arcade playfield.
  const pf = arcadePlayfield();
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (s.kind[id] !== EntityKind.character || ((s.flags[id] ?? 0) & EntityFlag.alive) === 0)
      continue;
    const [x, y] = [s.x[id] ?? 0, s.y[id] ?? 0];
    if (
      x < pf.x ||
      y < pf.y ||
      x + (s.w[id] ?? 0) > pf.x + pf.w ||
      y + (s.h[id] ?? 0) > pf.y + pf.h
    )
      fail(`character ${String(id)} outside the playfield at (${String(x)}, ${String(y)})`);
  }
  const left =
    (s.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] ?? 0) - (s.world[World.tick] ?? 0);
  if (left > Math.max(KO_HIT_STOP_TICKS, SUPER_FREEZE_TICKS))
    fail(`freeze of ${String(left)} ticks`);
  // Guarded and parried hits stop the clock too (FUN-DESIGN 2.8).
  const stopping: number[] = [
    SimEventKind.hitConfirmed,
    SimEventKind.guarded,
    SimEventKind.parried,
  ];
  const hits = events.filter((e) => stopping.includes(e.kind)).length;
  const stops = events.filter(
    (e) => e.kind === SimEventKind.hitStop && e['cause'] !== HitStopCause.super,
  ).length;
  // Every hit stops the clock; a KO that no hit caused takes the round's KO stop (one per `ko`).
  const kos = events.filter((e) => e.kind === SimEventKind.ko).length;
  if (stops < hits || stops > hits + kos) fail('hit without hit-stop');
  if (hits > 0 && !isFrozen(s)) fail('hit did not freeze');
  // Stun and knockback (FUN-DESIGN 2.3): the caps hold, a stun never outlasts its combo's budget, and walls hold y too.
  const g = now(s);
  for (let i = 0; i < MAX_ENTITIES; i++) {
    const e = i * ARCADE_E;
    const juggle = s.arcade[e + ArcadeE.juggle] ?? 0;
    const total = s.arcade[e + ArcadeE.comboStunTotal] ?? 0;
    if (
      juggle > JUGGLE_LIMIT ||
      total > SUPER_COMBO_STUN_CAP_TICKS ||
      total < -SUPER_COMBO_STUN_CAP_TICKS
    )
      fail(`juggle ${String(juggle)}, stun total ${String(total)}`);
    if ((s.arcade[e + ArcadeE.stunUntil] ?? 0) - g > Math.max(0, total))
      fail(`stun of ${String(i)} outlasts its combo budget`);
    const f = s.flags[i] ?? 0;
    if (
      s.kind[i] !== EntityKind.character ||
      (f & EntityFlag.alive) === 0 ||
      (f & EntityFlag.benched) !== 0
    )
      continue;
    const y = s.y[i] ?? 0;
    if (y < w.arena.y || y + (s.h[i] ?? 0) > w.arena.y + w.arena.h)
      fail(`character ${String(i)} outside arena in y`);
  }
  // Combos (FUN-DESIGN 2.4): the juggle cap bounds a combo at JUGGLE_LIMIT + 2 hits (start, juggles, the capped hit).
  for (let t = 0; t < TEAM_COUNT; t++) {
    const hits = s.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.comboHits] ?? 0;
    if (hits < 0 || hits > JUGGLE_LIMIT + 2)
      fail(`team ${String(t)} combo of ${String(hits)} hits`);
  }
  for (const e of events) {
    if (e.kind === SimEventKind.comboEnded && (e['hits'] ?? 0) < 1) fail('empty combo ended');
  }
  // Hyper meter (FUN-DESIGN 2.5): within 0..METER_MAX, and a team's last meterLevel of the tick names its bars.
  for (let t = 0; t < TEAM_COUNT; t++) {
    const meter = s.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.meter] ?? 0;
    if (meter < 0 || meter > METER_MAX) fail(`team ${String(t)} meter ${String(meter)}`);
    const last = events.filter((e) => e.kind === SimEventKind.meterLevel && e['team'] === t).at(-1);
    if (last && last['bars'] !== Math.floor(meter / METER_BAR))
      fail(`meterLevel ${String(last['bars'])} for meter ${String(meter)}`);
  }
  // Supers (FUN-DESIGN 2.5): `superState` names the team's one live super entity, owned by a character of the team.
  for (let t = 0; t < TEAM_COUNT; t++) {
    const fx = (s.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.superState] ?? 0) - 1;
    let live = 0;
    for (let i = 0; i < MAX_ENTITIES; i++) {
      if (
        s.kind[i] === EntityKind.effect &&
        s.defId[i] === SUPER_DEF &&
        s.team[i] === t &&
        ((s.flags[i] ?? 0) & EntityFlag.alive) !== 0
      )
        live++;
    }
    if (
      live !== (fx >= 0 ? 1 : 0) ||
      (fx >= 0 && (s.defId[fx] !== SUPER_DEF || s.team[s.owner[fx] ?? 0] !== t))
    )
      fail(`team ${String(t)} super state ${String(fx)} with ${String(live)} live supers`);
  }
  for (const e of events) {
    if (e.kind === SimEventKind.superStarted && !isFrozen(s)) fail('super did not freeze');
    // Delayed hyper (docs/design/delayed-hyper.md): a chained superStarted comes only in a tick with its team's superEnded.
    if (e.kind === SimEventKind.superStarted && e['chained'] === 1) {
      const team = s.team[e['caster'] ?? 0];
      const ended = events.some(
        (o) => o.kind === SimEventKind.superEnded && s.team[o['caster'] ?? 0] === team,
      );
      if (!ended) fail('chained super without a superEnded of its team');
    }
  }
  // Input buffer (FUN-DESIGN 2.12): no press is stamped in the future; `pressUsed` holds press bits and CHORD_FLAG only.
  for (let t = 0; t < TEAM_COUNT; t++) {
    const b = ARCADE_TEAM_BASE + t * ARCADE_T;
    for (let k = 0; k < PRESS_BITS.length; k++) {
      if ((s.arcade[b + ArcadeT.pressTick + k] ?? 0) - 1 > g)
        fail(`team ${String(t)} press ${String(k)} in the future`);
    }
    if (
      ((s.arcade[b + ArcadeT.pressUsed] ?? 0) & ~(CHORD_FLAG | APOCALYPSE_USED_FLAG | ((1 << PRESS_BITS.length) - 1))) !==
      0
    )
      fail('bad pressUsed');
  }
  // Dash (FUN-DESIGN 2.7): a dash lasts at most DASH_TICKS and its next one is ready no sooner than DASH_COOLDOWN_TICKS
  // after its start (a perfect dodge of a melee swing refunds it, SIM_VERSION 50); `dashed` books that on its tick, and a perfect dodge marks its dash.
  for (let i = 0; i < MAX_ENTITIES; i++) {
    const until = s.arcade[i * ARCADE_E + ArcadeE.dashUntil] ?? 0;
    const ready = s.arcade[i * ARCADE_E + ArcadeE.dashReadyAt] ?? 0;
    if (
      until - g >= DASH_TICKS ||
      (until > 0 &&
        (s.arcade[i * ARCADE_E + ArcadeE.dashDodged] ?? 0) === 0 &&
        ready - until < DASH_COOLDOWN_TICKS - DASH_TICKS)
    )
      fail(`dash of ${String(i)}`);
  }
  for (const e of events) {
    const at = (f: number): number => s.arcade[e.sourceId * ARCADE_E + f] ?? 0;
    if (e.kind === SimEventKind.dashed && at(ArcadeE.dashReadyAt) !== g - 1 + (at(ArcadeE.rollMark) === 0 ? DASH_COOLDOWN_TICKS : at(ArcadeE.rollMark) < 0 ? superJumpCooldownTicks(s.defId[e.sourceId] ?? 0) : ROLL_COOLDOWN_TICKS))
      fail('dash cooldown');
    if (e.kind === SimEventKind.perfectDodge && at(ArcadeE.dashDodged) !== 1)
      fail('unmarked perfect dodge');
  }
  // Weather (FUN-DESIGN 2.14): a known kind with a timer within WEATHER_TICKS (an empty slot is all zero), and no
  // character's next cast more than WEATHER_COOLDOWN_TICKS away.
  const weather = s.arcade[ARCADE_WORLD_BASE + ArcadeW.weather] ?? 0;
  const wLeft = (s.arcade[ARCADE_WORLD_BASE + ArcadeW.weatherUntil] ?? 0) - g;
  const owner = s.arcade[ARCADE_WORLD_BASE + ArcadeW.weatherTeam] ?? 0;
  if (
    weather === 0
      ? wLeft !== -g || owner !== 0
      : weather > 5 || wLeft < 0 || wLeft >= WEATHER_TICKS || owner > 1
  ) {
    fail(`weather ${String(weather)} with ${String(wLeft)} ticks left, team ${String(owner)}`);
  }
  for (let i = 0; i < MAX_ENTITIES; i++) {
    if ((s.arcade[i * ARCADE_E + ArcadeE.weatherReadyAt] ?? 0) - g > WEATHER_COOLDOWN_TICKS)
      fail(`weather cooldown of ${String(i)}`);
  }
  checkRounds(w, events, fail);
}

/**
 * Rounds (FUN-DESIGN 2.10): a known phase, at most 3 rounds and 2 wins a side, a timer within its 4500 game ticks; a hit
 * lands only in the fight (or on the tick whose hit ended it with a KO); `roundEnded` reports the stored wins, and
 * `matchEnded` comes only in `over` with a side on 2 wins.
 */
export function checkRounds(
  w: SimWorld,
  events: readonly SimEvent[],
  fail: (m: string) => never,
): void {
  const s = w.state;
  const phase = s.arcade[ARCADE_WORLD_BASE + ArcadeW.phase] ?? -1;
  const round = s.arcade[ARCADE_WORLD_BASE + ArcadeW.round] ?? 0;
  const timer = s.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] ?? -1;
  const won = [0, 1].map((t) => s.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT.roundsWon] ?? 0);
  if (phase < RoundPhase.intro || phase > RoundPhase.over) fail(`phase ${String(phase)}`);
  if (round < 1 || round > 3) fail(`round ${String(round)}`);
  if (timer < 0 || timer > ROUND_TIMER_TICKS) fail(`round timer ${String(timer)}`);
  if (won.some((n) => n > ROUNDS_TO_WIN + 1)) fail(`round wins ${won.join('-')}`);
  const has = (kind: number): boolean => events.some((e) => e.kind === kind);
  if (has(SimEventKind.hitConfirmed) && phase !== RoundPhase.fight && !has(SimEventKind.ko))
    fail('hit outside the fight');
  for (const e of events) {
    if (e.kind === SimEventKind.roundEnded && (e['won0'] !== won[0] || e['won1'] !== won[1]))
      fail('roundEnded wins differ from the state');
    if (
      e.kind === SimEventKind.matchEnded &&
      (phase !== RoundPhase.over || Math.max(won[0] ?? 0, won[1] ?? 0) < ROUNDS_TO_WIN)
    )
      fail('matchEnded before a side has 2 round wins');
  }
}
