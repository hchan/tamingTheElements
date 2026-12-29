import {
  CHARGE_TICKS, ChargeEnd, COMBO_STUN_CAP_TICKS, SUPER_COMBO_STUN_CAP_TICKS, DASH_INVULN_FROM, DASH_INVULN_TO, DASH_RECOVERY_TICKS, DASH_TICKS, ROLL_RECOVERY_TICKS, JUGGLE_LIMIT, JUGGLE_STUN_STEP,
  MIN_HIT_STUN_TICKS, RECOVERY_INVULN_TICKS, RecoveredReason, STUN_IMMUNE_TICKS, TRAP_CAST_TICKS, TRAP_COOLDOWN_TICKS, TRAP_PUDDLE_SLOW_PM, TrapKind,
  WEATHER_COOLDOWN_TICKS, WEATHER_RECOVERY_TICKS,
} from '../../../data/arcade';
import { ASH_MAW_ENABLED, BLOAT_SLIME_ENABLED, BRINE_LEECH_ENABLED, CHIME_COOLDOWN_TICKS, CHIME_OWNER, DEVIL_COOLDOWN_TICKS, DEVIL_OWNER, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED, FLUTTER_COOLDOWN_TICKS, FLUTTER_OWNER, GNARLROOT_ENABLED, GNARL_COOLDOWN_TICKS, GNARL_OWNER, GRAVE_TUSKS_ENABLED, LAVA_COOLDOWN_TICKS, LAVA_CRACK_ENABLED, LAVA_OWNER, LEECH_COOLDOWN_TICKS, LEECH_OWNER, MAW_COOLDOWN_TICKS, MAW_OWNER, RESONANCE_CHIME_ENABLED, RIME_URCHIN_ENABLED, SHELL_COOLDOWN_TICKS, SHELL_OWNER, SLIME_COOLDOWN_TICKS, SLIME_OWNER, STONE_SHELL_ENABLED, TUSK_COOLDOWN_TICKS, TUSK_OWNER, URCHIN_COOLDOWN_TICKS, URCHIN_OWNER, LEECH_SLOW_PM, SHORT_SUPER_STUN_ENABLED, SHORT_SUPER_STUN_PM, SHORT_HIT_STUN_ENABLED, SHORT_HIT_STUN_PM, LONG_RECOVERY_INVULN_ENABLED, LONG_RECOVERY_INVULN_TICKS, SNAG_ROOT_COUNTS_IN_STUN_BUDGET, SNAG_ROOT_TICKS } from '../../../data/arcade-traps';
import { SIZE_ONE, sizeOfDef, sizeRootPm } from '../../../data/size';
import { superJumpRecoveryTicks } from '../../../data/arcade-super-jump';
import { CHARACTERS } from '../../../data/characters';
import { MINIONS_DEFAULT } from '../../../data/arcade-minions';
import { flagBit } from '../../../flags';
import { inFight, isArcade, now } from '../../clock';
import { Cmd } from '../../commands';
import { SimEventKind, type EventSink } from '../../events';
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, EntityFlag, MAX_ENTITIES, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, World as W, type SimState,
} from '../../state';
import type { SimWorld } from '../../world';
import { ccHeld } from './cc-state';
import { minionRowOf } from './trap-minion-row';
import { endCharge } from './charge-move';

/** True while an Arcade hit-stun holds `id` (`stunUntil` is in game ticks). Never true in Classic. */
export function isStunned(s: SimState, id: number): boolean {
  return isArcade(s) && (s.arcade[id * ARCADE_E + ArcadeE.stunUntil] ?? 0) > now(s);
}

const TRAINING_HIT_STUN_BIT = flagBit('xTrainingHitStun');

/**
 * True when a plain hit on `id` skips the stun-immune window: flag xTrainingHitStun on (training only, default off) and `id` is on
 * team 1, the practice dummy. Reads the hashed world flag bit, so it is false in every normal match.
 */
export function forcedHitStun(s: SimState, id: number): boolean {
  return ((s.world[W.flags] ?? 0) & TRAINING_HIT_STUN_BIT) !== 0 && s.team[id] === 1;
}

/**
 * True in the STUN_IMMUNE_TICKS after `id`'s last stun ended (natural end or a cap recovery), read from `stunUntil`: a plain
 * hit then deals damage and knockback but starts no stun (SIM_VERSION 98). Parry, guard break and supers ignore it. Never true in Classic.
 */
export function stunImmune(s: SimState, id: number): boolean {
  if (!isArcade(s)) return false;
  const u = s.arcade[id * ARCADE_E + ArcadeE.stunUntil] ?? 0;
  const g = now(s);
  return inImmuneWindow(u, g);
}

/** True when a stun that ended (or ends) at `until` is still within STUN_IMMUNE_TICKS of game tick `g`; shared by stunImmune and the super carry. */
function inImmuneWindow(until: number, g: number): boolean {
  return until > 0 && until <= g && g - until < STUN_IMMUNE_TICKS;
}

/** The 1-based tick of `id`'s dash this game tick (FUN-DESIGN 2.7), 0 when it is not dashing. Always 0 in Classic. */
export function dashTick(s: SimState, id: number): number {
  const until = s.arcade[id * ARCADE_E + ArcadeE.dashUntil] ?? 0;
  const g = now(s);
  return g < until ? g - until + DASH_TICKS + 1 : 0;
}

/** The 1-based tick of `id`'s charge this game tick (FUN-DESIGN 2.17), 0 when it is not charging. Always 0 in Classic. */
export function chargeTick(s: SimState, id: number): number {
  const until = s.arcade[id * ARCADE_E + ArcadeE.chargeUntil] ?? 0;
  const g = now(s);
  return g < until ? g - until + CHARGE_TICKS + 1 : 0;
}

/** True on `id`'s invulnerable dash ticks (DASH_INVULN_FROM..DASH_INVULN_TO). */
/** True while `id`'s latest dash (and its recovery) is a roll: the mark equals the dash end (an interrupt moves the end). */
export function isRoll(s: SimState, id: number): boolean {
  const e = id * ARCADE_E;
  const mark = s.arcade[e + ArcadeE.rollMark] ?? 0;
  return mark !== 0 && mark === (s.arcade[e + ArcadeE.dashUntil] ?? 0);
}

/** True while `id`'s latest dash (and its recovery) is a super jump: the mark is the negated dash end (so never a roll). */
export function isSuperJump(s: SimState, id: number): boolean {
  const e = id * ARCADE_E;
  const mark = s.arcade[e + ArcadeE.rollMark] ?? 0;
  return mark !== 0 && mark === -(s.arcade[e + ArcadeE.dashUntil] ?? 0);
}

/** Ticks `id` cannot act after its dash: SUPER_JUMP_RECOVERY_TICKS after a super jump, ROLL_RECOVERY_TICKS after a roll, else DASH_RECOVERY_TICKS. */
export function dashRecoveryTicks(s: SimState, id: number): number {
  return isSuperJump(s, id) ? superJumpRecoveryTicks(s.defId[id] ?? 0) : isRoll(s, id) ? ROLL_RECOVERY_TICKS : DASH_RECOVERY_TICKS;
}

export function isDashInvulnerable(s: SimState, id: number): boolean {
  const t = dashTick(s, id);
  return t >= DASH_INVULN_FROM && t <= DASH_INVULN_TO && !isRoll(s, id) && !isSuperJump(s, id);
}

/**
 * True while `id` is invulnerable in Arcade: projectiles pass through it and melee does not touch it. Outside the
 * `fight` phase (intro, KO, round end) everyone is, and a dasher is on its invulnerable dash ticks.
 */
export function isInvulnerable(s: SimState, id: number): boolean {
  const until = s.arcade[id * ARCADE_E + ArcadeE.invulnUntil] ?? 0;
  return isArcade(s) && (until > now(s) || !inFight(s) || isDashInvulnerable(s, id));
}

/**
 * True while `id` casts a super (arcade/super.ts): its team's `superState` holds the super entity id + 1 and `id` owns
 * it. Never true in Classic.
 */
export function inSuper(s: SimState, id: number): boolean {
  if (!isArcade(s)) return false;
  const fx = (s.arcade[ARCADE_TEAM_BASE + (s.team[id] ?? 0) * ARCADE_T + ArcadeT.superState] ?? 0) - 1;
  return fx >= 0 && s.owner[fx] === id;
}

/**
 * True in `id`'s WEATHER_RECOVERY_TICKS after its weather cast (FUN-DESIGN 2.14), read from its `weatherReadyAt` (0
 * before a first cast, so never true then, nor in Classic).
 */
export const inWeatherRecovery = (s: SimState, id: number): boolean =>
  now(s) < (s.arcade[id * ARCADE_E + ArcadeE.weatherReadyAt] ?? 0) - WEATHER_COOLDOWN_TICKS + WEATHER_RECOVERY_TICKS;

/** Signature trap kinds by owner hero id: the cooldown `castTrap` (arcade/trap.ts) sets and the flag default that turns the kind on. */
export const TRAP_KIND_COOLDOWNS: readonly { readonly owner: string; readonly ticks: number; readonly on: boolean }[] = [
  { owner: GNARL_OWNER, ticks: GNARL_COOLDOWN_TICKS, on: GNARLROOT_ENABLED },
  { owner: FLUTTER_OWNER, ticks: FLUTTER_COOLDOWN_TICKS, on: EMBER_FLUTTER_ENABLED },
  { owner: DEVIL_OWNER, ticks: DEVIL_COOLDOWN_TICKS, on: DUST_DEVIL_ENABLED },
  { owner: SHELL_OWNER, ticks: SHELL_COOLDOWN_TICKS, on: STONE_SHELL_ENABLED },
  { owner: TUSK_OWNER, ticks: TUSK_COOLDOWN_TICKS, on: GRAVE_TUSKS_ENABLED },
  { owner: CHIME_OWNER, ticks: CHIME_COOLDOWN_TICKS, on: RESONANCE_CHIME_ENABLED },
  { owner: URCHIN_OWNER, ticks: URCHIN_COOLDOWN_TICKS, on: RIME_URCHIN_ENABLED },
  { owner: MAW_OWNER, ticks: MAW_COOLDOWN_TICKS, on: ASH_MAW_ENABLED },
  { owner: LEECH_OWNER, ticks: LEECH_COOLDOWN_TICKS, on: BRINE_LEECH_ENABLED },
  { owner: LAVA_OWNER, ticks: LAVA_COOLDOWN_TICKS, on: LAVA_CRACK_ENABLED },
  { owner: SLIME_OWNER, ticks: SLIME_COOLDOWN_TICKS, on: BLOAT_SLIME_ENABLED },
];

/**
 * The cooldown `castTrap` (arcade/trap.ts) set for the trap `id` planted: the signature kind's own cooldown (TUSK, SHELL, GNARL, ...) when that
 * owner's flag is on, else TRAP_COOLDOWN_TICKS. `thorn` (default GNARLROOT_ENABLED) is the Gnarlroot flag; `flags` (owner hero id -> on, default
 * each kind's flag constant) overrides the others (tests). Keyed by owner only, like the cast; the cast also needs the trap kind to match (Lavax
 * with `withSummons` plants a Moth, not Lava), which this does not model.
 */
export function trapCooldownTicks(s: SimState, id: number, thorn: boolean = GNARLROOT_ENABLED, flags: Readonly<Record<string, boolean>> = {}, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): number {
  const mr = minionRowOf(s, id, minions);
  if (mr) return mr.cooldown;
  const hero = CHARACTERS[s.defId[id] ?? 0]?.id;
  for (const k of TRAP_KIND_COOLDOWNS) {
    if (k.owner !== hero) continue;
    const on = k.owner === GNARL_OWNER ? thorn : (flags[k.owner] ?? k.on);
    return on ? k.ticks : TRAP_COOLDOWN_TICKS;
  }
  return TRAP_COOLDOWN_TICKS;
}

/** True in `id`'s TRAP_CAST_TICKS after it plants a trap (arcade/trap.ts): it may not walk. Read from `trapReadyAt` minus the planted trap's cooldown. */
export const inTrapRecovery = (s: SimState, id: number, thorn: boolean = GNARLROOT_ENABLED, flags: Readonly<Record<string, boolean>> = {}, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): boolean =>
  now(s) < (s.arcade[id * ARCADE_E + ArcadeE.trapReadyAt] ?? 0) - trapCooldownTicks(s, id, thorn, flags, minions) + TRAP_CAST_TICKS;

/** True when a Brine Leech (Curomo's armed-then-latched Puddle, `armAt` < 0) of the other team rides `id`. */
function leechLatched(s: SimState, id: number): boolean {
  const a = s.arcade;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;
    if ((a[b + TrapF.kind] ?? 0) !== TrapKind.puddle || (a[b + TrapF.armAt] ?? 0) >= 0) continue;
    if (a[b + TrapF.team] === (s.team[id] ?? 0)) continue;
    if (CHARACTERS[s.defId[a[b + TrapF.owner] ?? 0] ?? 0]?.id === LEECH_OWNER) return true;
  }
  return false;
}

/**
 * `id`'s walk speed per mille from a Puddle trap: TRAP_PUDDLE_SLOW_PM while its `trapSlowUntil` runs, else 1000. With `leech` (the
 * BRINE_LEECH_ENABLED flag) on and a Brine Leech latched on `id` it is LEECH_SLOW_PM instead (a 30% slow).
 */
export const trapSlowPm = (s: SimState, id: number, leech: boolean = BRINE_LEECH_ENABLED): number =>
  now(s) < (s.arcade[id * ARCADE_E + ArcadeE.trapSlowUntil] ?? 0) ? (leech && leechLatched(s, id) ? LEECH_SLOW_PM : TRAP_PUDDLE_SLOW_PM) : 1000;

/**
 * `canAct` without the cast recovery (the `frozen` flag) and the guard: not stunned nor block-stunned, not casting a
 * super, not held by hard crowd control (`ccHeld`), in the `fight` phase, not dashing nor in the DASH_RECOVERY_TICKS after a
 * dash, not charging, not in weather recovery and not in a support cast. A Snag root, a held guard, a run and trap recovery do not count.
 * Always true in Classic (the block is empty).
 */
export function isFree(s: SimState, id: number): boolean {
  return !isStunned(s, id) && isFreeButStun(s, id);
}

/** `isFree` with the hit-stun left out. */
function isFreeButStun(s: SimState, id: number): boolean {
  const e = id * ARCADE_E;
  const dash = s.arcade[e + ArcadeE.dashUntil] ?? 0;
  const g = now(s);
  return !ccHeld(s, id) && !inSuper(s, id) && inFight(s) && !(dash > 0 && g < dash + dashRecoveryTicks(s, id)) &&
    (s.arcade[e + ArcadeE.chargeUntil] ?? 0) <= g &&
    (s.arcade[e + ArcadeE.blockUntil] ?? 0) <= g && (s.arcade[e + ArcadeE.supportCastUntil] ?? 0) <= g && !inWeatherRecovery(s, id);
}

/** `isFree` and out of cast recovery: `canAct` without the guard (Classic's whole `canAct`). */
export const isReady = (s: SimState, id: number): boolean => ((s.flags[id] ?? 0) & EntityFlag.frozen) === 0 && isFree(s, id);

/** True while `id`'s team holds `Cmd.guard` (its `prevCmd`, this tick's command). Never true in Classic. */
const guardHeld = (s: SimState, id: number): boolean =>
  ((s.arcade[ARCADE_TEAM_BASE + (s.team[id] ?? 0) * ARCADE_T + ArcadeT.prevCmd] ?? 0) & Cmd.guard) !== 0;

/**
 * True while `id` guards (FUN-DESIGN 2.8): block-stunned, or holding `Cmd.guard` while it could act otherwise. Only
 * the controlled character is ever hit, so the team's held guard is its own.
 */
export function isGuarding(s: SimState, id: number): boolean {
  return (s.arcade[id * ARCADE_E + ArcadeE.blockUntil] ?? 0) > now(s) || (guardHeld(s, id) && isReady(s, id));
}

/**
 * Whether `id` may move or cast (FUN-DESIGN 2.1). Classic: not frozen, exactly the old check. Arcade: also `isFree`
 * and not holding guard.
 */
export function canAct(world: SimWorld, id: number): boolean {
  const s = world.state;
  return isReady(s, id) && !guardHeld(s, id);
}

/** `canAct` as it would be with no hit-stun on `id`: what a Run that breaks the stun still needs (arcade/run.ts). */
export function canActButStun(world: SimWorld, id: number): boolean {
  const s = world.state;
  return ((s.flags[id] ?? 0) & EntityFlag.frozen) === 0 && isFreeButStun(s, id) && !guardHeld(s, id);
}

/** Post-cap invulnerability ticks: RECOVERY_INVULN_TICKS, or the parked lever's longer value when `enabled` (default off). */
export function recoveryInvulnTicks(enabled: boolean = LONG_RECOVERY_INVULN_ENABLED): number {
  return enabled ? LONG_RECOVERY_INVULN_TICKS : RECOVERY_INVULN_TICKS;
}

/** Per-hit stun ticks after the juggle step: unchanged, or (parked lever 3, `enabled`) scaled by SHORT_HIT_STUN_PM and floored at MIN_HIT_STUN_TICKS. Default off. */
export function hitStunTicks(base: number, juggle: number, enabled: boolean = SHORT_HIT_STUN_ENABLED): number {
  const t = Math.max(MIN_HIT_STUN_TICKS, base - JUGGLE_STUN_STEP * juggle);
  return enabled ? Math.max(MIN_HIT_STUN_TICKS, Math.floor((t * SHORT_HIT_STUN_PM) / 1000)) : t;
}

/** Stun ticks a super hit applies: unchanged, or (parked lever 7, `enabled`) scaled by SHORT_SUPER_STUN_PM and floored at MIN_HIT_STUN_TICKS. Plain hits pass `sup` false. Default off. */
export function superStunTicks(ticks: number, sup: boolean, enabled: boolean = SHORT_SUPER_STUN_ENABLED): number {
  return enabled && sup ? Math.max(MIN_HIT_STUN_TICKS, Math.floor((ticks * SHORT_SUPER_STUN_PM) / 1000)) : ticks;
}

/** Ends the victim's combo early: no stun, a fresh juggle and stun budget, RECOVERY_INVULN_TICKS of invulnerability. */
function recover(s: SimState, sink: EventSink, source: number, victim: number, reason: number): void {
  const e = victim * ARCADE_E;
  const g = now(s);
  s.arcade[e + ArcadeE.stunUntil] = g;
  s.arcade[e + ArcadeE.juggle] = 0;
  s.arcade[e + ArcadeE.comboStunTotal] = 0;
  s.arcade[e + ArcadeE.wallBounced] = 0;
  s.arcade[e + ArcadeE.invulnUntil] = g + recoveryInvulnTicks();
  sink.emit(source, SimEventKind.recovered, { id: victim, reason });
}

/**
 * Emits `recovered` (reason 0) for each live character whose stun ran out, once: a stun is live while
 * `comboStunTotal > 0`, which the caps already zero when they end a stun (with their own `recovered`). An expired stun keeps its
 * budget as `-comboStunTotal` (SIM_VERSION 119): a super landing within STUN_IMMUNE_TICKS of the expiry carries it (see `applyStun`).
 */
export function expireStuns(world: SimWorld, sink: EventSink): void {
  const s = world.state;
  const g = now(s);
  for (let id = 0; id < MAX_ENTITIES; id++) {
    const e = id * ARCADE_E;
    const total = s.arcade[e + ArcadeE.comboStunTotal] ?? 0;
    if (total <= 0 || (s.arcade[e + ArcadeE.stunUntil] ?? 0) > g) continue;
    s.arcade[e + ArcadeE.comboStunTotal] = -total; // expired, budget remembered for a super landing inside the immunity window (SIM_VERSION 119)
    if (((s.flags[id] ?? 0) & (EntityFlag.alive | EntityFlag.dead)) !== EntityFlag.alive) continue;
    sink.emit(id, SimEventKind.recovered, { id, reason: RecoveredReason.stunEnded });
  }
}

/**
 * Applies `base` ticks of hit-stun to `victim` (FUN-DESIGN 2.3). A hit on a free victim starts a combo (juggle 0, stun
 * budget and wall bounce reset); a hit while stunned raises `juggle` and stuns `base - JUGGLE_STUN_STEP * juggle`, never under MIN_HIT_STUN_TICKS.
 * Stun only extends (`stunUntil` never moves back) and `comboStunTotal` sums the extensions, so the chain is at most
 * `comboStunTotal` game ticks long. Caps: a hit at `juggle >= JUGGLE_LIMIT`, or one that would push the chain past COMBO_STUN_CAP_TICKS, ends
 * the stun with `recovered` (reason 1 or 2) and RECOVERY_INVULN_TICKS of invulnerability instead. A super (`sup`, SIM_VERSION 117) skips
 * the juggle cap (its hits and root would otherwise trip it after a short prefix) and, since SIM_VERSION 118, obeys the longer
 * SUPER_COMBO_STUN_CAP_TICKS, so a second or third super cannot extend the chain. It still counts `juggle` and `comboStunTotal`, so a plain hit
 * after it recovers at once. SIM_VERSION 119: a super hit that would pass the cap is shortened to the room left (it recovers only when no
 * room is left), and a super landing on or within STUN_IMMUNE_TICKS of the previous stun's expiry continues that chain's budget instead of
 * starting a fresh one, so the unbroken stun run stays within SUPER_COMBO_STUN_CAP_TICKS across the expiry seam. Either way it ends the victim's
 * dash (its DASH_RECOVERY_TICKS still follow) or charge (`chargeEnded`, reason interrupted).
 */
/**
 * Parked lever (ideas/done/stun-retune-snag-streak-levers-slice.md, NO-GO): when `enabled`, the ticks left on a Snag root count into
 * a fresh stun chain's budget. The root's own full length (the Snag hit just set it) is not counted, so the Snag hit keeps its stun.
 * Off: returns 0 (SIM_VERSION 149 behaviour).
 */
export function rootStunSeed(rootLeft: number, rootFull: number, enabled: boolean): number {
  if (!enabled || rootLeft <= 0 || rootLeft >= rootFull) return 0;
  return Math.min(rootLeft, COMBO_STUN_CAP_TICKS);
}

export function applyStun(world: SimWorld, sink: EventSink, source: number, victim: number, base: number, sup = false): void {
  const s = world.state;
  const a = s.arcade;
  const e = victim * ARCADE_E;
  const g = now(s);
  if ((a[e + ArcadeE.dashUntil] ?? 0) > g) a[e + ArcadeE.dashUntil] = g;
  if ((a[e + ArcadeE.chargeUntil] ?? 0) > g) endCharge(s, sink, victim, ChargeEnd.interrupted);
  const until = a[e + ArcadeE.stunUntil] ?? 0;
  // A super whose own hit just recovered the victim (this tick) must not restart a chain with its root (SIM_VERSION 119).
  if (sup && (a[e + ArcadeE.invulnUntil] ?? 0) === g + recoveryInvulnTicks()) return;
  if (until <= g) {
    const prev = a[e + ArcadeE.comboStunTotal] ?? 0;
    a[e + ArcadeE.juggle] = 0;
    const size = sizeOfDef(s.defId[victim] ?? 0);
    const rootFull = size === SIZE_ONE ? SNAG_ROOT_TICKS : Math.floor((SNAG_ROOT_TICKS * sizeRootPm(size)) / 1000);
    const seed = rootStunSeed((a[e + ArcadeE.rootUntil] ?? 0) - g, rootFull, SNAG_ROOT_COUNTS_IN_STUN_BUDGET);
    a[e + ArcadeE.comboStunTotal] = sup && inImmuneWindow(until, g) ? Math.abs(prev) : seed;
    a[e + ArcadeE.wallBounced] = 0;
  } else if (!sup && (a[e + ArcadeE.juggle] ?? 0) >= JUGGLE_LIMIT) {
    recover(s, sink, source, victim, RecoveredReason.juggleCap);
    return;
  } else {
    // A super's hits count juggle only up to the limit (the next plain hit recovers either way), so it never exceeds JUGGLE_LIMIT.
    a[e + ArcadeE.juggle] = Math.min(JUGGLE_LIMIT, (a[e + ArcadeE.juggle] ?? 0) + 1);
  }
  const ticks = superStunTicks(hitStunTicks(base, a[e + ArcadeE.juggle] ?? 0), sup);
  const added = g + ticks - Math.max(until, g);
  if (added <= 0) return;
  const prior = a[e + ArcadeE.comboStunTotal] ?? 0;
  const room = (sup ? SUPER_COMBO_STUN_CAP_TICKS : COMBO_STUN_CAP_TICKS) - prior;
  if (added > room && !(sup && room > 0)) {
    recover(s, sink, source, victim, RecoveredReason.stunCap);
    return;
  }
  const take = Math.min(added, room); // a super is clamped to the remaining room; a plain hit never gets here with take < added
  a[e + ArcadeE.stunUntil] = Math.max(until, g) + take;
  a[e + ArcadeE.comboStunTotal] = prior + take;
}
