import { ALL_ABILITIES } from '../../../data/abilities-all';
import {
  CHARGE_STUN_TICKS, GUARD_CHIP_PM, HIT_STOP_TICKS, HIT_STUN_TICKS, HitStopCause, HitStrength, CORNER_PUSH_RANGE_PX, KNOCKBACK_Q4, KO_HIT_STOP_TICKS,
  PARRY_HIT_STOP_TICKS, TRAP_HIT_FLOOR, TRAP_PM_CAP, TRAP_SPIKE_STUN_TICKS, TUSK_STUN_TICKS, URCHIN_STUN_TICKS, COMBO_STUN_CAP_TICKS, comboScalePm, hitStrengthFor, hitStunFor, type HitStrengthValue,
} from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { arcadeRaceNumbers, arcadeSuperPm } from '../../arcade-numbers';
import { computeDamage, damageDealt } from '../../../rules/damage';
import { now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeT, ArcadeW, EntityFlag, EntityKind, World as W, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { damageDecreasePct, thornsDamageOf } from '../status';
import { ccOnHit, ccRiders, spendKindled } from './cc';
import { addComboDamage, capSuperDamage, comboHit, isCounterHit, isSuperShot } from './combo';
import { cornerPushback, knockbackDir, setKnockback } from './knockback';
import { breakMending, otRiders } from './over-time';
import { holdRunThroughStun } from './run-move';
import { applyWound,displaceVictim, riderDef } from './wound';
import { meterOnHit } from './meter';
import { blockHit, parry } from './guard';
import { gemBubbleAbsorb, gemHitPm, gemTidalSlow } from './gem-effects';
import { gemGustPull, gemSkinPm } from './gem-earth-air';
import { elementalDamagePm } from './elemental-buff';
import { breakRootOnHit } from './snag';
import { applyStun, chargeTick, forcedHitStun, isGuarding, stunImmune } from './stun';
import { capDamage, terrainDamagePm } from './terrain';
import { LUMINANCE_SIM_ON, luminanceDamage } from './luminance';
import { weatherDamage } from './weather';

/** Strength tier per ability def index (set A then set B: the ABILITY_DEFS order of projectile.ts and melee.ts). */
export const HIT_STRENGTH: readonly HitStrengthValue[] = ALL_ABILITIES.map((d) =>
  hitStrengthFor(d.id, d.damage ?? 0, d.kind === 'melee'),
);
/** Base hit-stun per ability def index (FUN-DESIGN 2.3; Tornado and Entangling Vines stun 60). */
export const HIT_STUN: readonly number[] = ALL_ABILITIES.map((d, i) =>
  hitStunFor(d.id, HIT_STRENGTH[i] ?? HitStrength.light),
);
/**
 * Special hit def ids, pinned (SIM_VERSION 68) at 0x100 and up, out of the ability index range (every ability index is
 * below MAX_ABILITY_DEFS, state.ts), so adding abilities never shifts them. The super's is hashed (its effect entity's
 * `defId`), so changing any of these values is a sim change. No HIT_STRENGTH / HIT_STUN lookup takes them.
 * SUPER_DEF: the super's hitbox entity (arcade/super.ts), strength 3 (super).
 */
export const SUPER_DEF = 0x100;
/** Def id of the charge arrival hit (arcade/charge.ts): medium strength, CHARGE_STUN_TICKS of hit-stun. */
export const CHARGE_DEF = 0x101;
/** Def ids of the Fire Bomb blast and the Spike (arcade/trap.ts, WP 39): medium strength; the Spike stuns longer. */
export const TRAP_BOMB_DEF = 0x102;
export const TRAP_SPIKE_DEF = 0x103;
/** Def id of the Grave Tusks hit (arcade/trap.ts, dark flag GRAVE_TUSKS_ENABLED): a Spike hit with TUSK_STUN_TICKS of stun. */
export const TRAP_TUSK_DEF = 0x104;
/** Def id of the Rime Urchin hit (dark flag RIME_URCHIN_ENABLED): a Spike hit with URCHIN_STUN_TICKS of plain hit-stun and no TRAP_HIT_FLOOR. */
export const TRAP_URCHIN_DEF = 0x105;
/** Def id of the Resonance Chime ring (dark flag RESONANCE_CHIME_ENABLED): a medium trap hit with plain hit-stun and no TRAP_HIT_FLOOR. */
export const TRAP_CHIME_DEF = 0x106;
/** Ash Maw bite (Sindarosa slot 3): a medium trap hit that roots and burns but never stuns (design: a root instead of a stun). */
export const TRAP_MAW_DEF = 0x107;

/** Def index of the Snag throw (entangling-vines): its own hit never breaks the root it just set (parked lever 6). */
const SNAG_DEF = ALL_ABILITIES.findIndex((d) => d.id === 'entangling-vines');

const FREEZE_UNTIL = ARCADE_WORLD_BASE + ArcadeW.freezeUntil;
const FREEZE_KIND = ARCADE_WORLD_BASE + ArcadeW.freezeKind;

/**
 * Freezes the game clock for the `ticks` ticks after the current one (FUN-DESIGN 2.2): `freezeUntil` becomes
 * `max(freezeUntil, W.tick + 1 + ticks)`, never the sum, so overlapping hits do not stack. `freezeKind` keeps the cause
 * of the freeze that set the deadline. Emits `hitStop {ticks, cause}`.
 */
export function hitStop(world: SimWorld, sink: EventSink, source: number, ticks: number, cause: number): void {
  const a = world.state.arcade;
  const until = (world.state.world[W.tick] ?? 0) + 1 + ticks;
  if (until > (a[FREEZE_UNTIL] ?? 0)) {
    a[FREEZE_UNTIL] = until;
    a[FREEZE_KIND] = cause;
  }
  sink.emit(source, SimEventKind.hitStop, { ticks, cause });
}

/** True for the six trap defs (bomb, spike, tusk, urchin, chime, maw). */
export function isTrapDef(defIdx: number): boolean {
  return defIdx === TRAP_BOMB_DEF || defIdx === TRAP_SPIKE_DEF || defIdx === TRAP_TUSK_DEF || defIdx === TRAP_URCHIN_DEF
    || defIdx === TRAP_CHIME_DEF || defIdx === TRAP_MAW_DEF;
}

/**
 * The health an Arcade hit of ability `defIdx` would remove (before the victim's HP clamp): chart, weather, light cycle,
 * day phase (`luminance`, the flag unless a caller says otherwise), terrain cap, race pm (a trap takes it on its base,
 * floored at TRAP_HIT_FLOOR), elemental buffs, iced bonus `ccBonusPm`, combo scale `scalePm`, Giant and Stone skin.
 * Reads state only.
 */
export function arcadeHitAmount(
  s: SimState, attacker: number, victim: number, base: number, defIdx: number, sup: boolean, ccBonusPm: number, scalePm: number,
  luminance: boolean = LUMINANCE_SIM_ON,
): number {
  const attDef = CHARACTERS[s.defId[attacker] ?? 0];
  const attEl = attDef?.element ?? 'void';
  const defEl = CHARACTERS[s.defId[victim] ?? 0]?.element ?? 'void';
  // The attacker race's Arcade damage pm (FUN-DESIGN 2.13), a super takes arcadeSuperPm (1000 unless listed). A trap hit takes it on its base,
  // floored at TRAP_HIT_FLOOR, before the chart (WP 39e), so a low-damagePm race's trap is not worth 13 HP.
  const pm = sup ? arcadeSuperPm(attDef?.id ?? '') : arcadeRaceNumbers(attDef?.id ?? '')[1];
  const trap = isTrapDef(defIdx);
  const hitBase = trap ? Math.max((base * Math.min(pm, TRAP_PM_CAP)) / 1000, defIdx === TRAP_URCHIN_DEF || defIdx === TRAP_CHIME_DEF ? 0 : TRAP_HIT_FLOOR) : base;
  const racePm = trap ? 1000 : pm;
  const input = { base: hitBase, attackerMult: s.dmgMult[attacker] ?? 1, attEl, defEl, defReductionPct: damageDecreasePct(s, victim) };
  let charted = weatherDamage(s, computeDamage(input), attEl);
  // Luminance (archon-luminance-sim-slot), before the terrain cap: skipped while `luminance` is false.
  if (luminance) charted = luminanceDamage(s, charted, attEl, computeDamage({ ...input, attEl: 'void', defEl: 'void' }), true);
  // Stage terrain (FUN-DESIGN 2.15): the attacker's patch bonus, the total modifier capped against the plain hit.
  const tpm = terrainDamagePm(s, attacker);
  if (tpm !== 1000) charted = capDamage(charted, tpm, computeDamage({ ...input, attEl: 'void', defEl: 'void' }));
  // The race damage pm (a trap hit uses 1000; a super uses its arcadeSuperPm); 1000 keeps the value exact.
  const raced = racePm === 1000 ? charted : (charted * racePm) / 1000;
  // Ember and Stoneskin (FUN-DESIGN 2.24) on every hit, supers and traps too.
  const epm0 = elementalDamagePm(s, attacker, victim);
  const epm = ccBonusPm === 1000 ? epm0 : (epm0 * ccBonusPm) / 1000; // iced shatter bonus (flag withCrowdControl)
  const raw = epm === 1000 ? raced : (raced * epm) / 1000;
  // Unscaled hits keep the Classic value exactly (x * 1000 / 1000 can round).
  const scaled = scalePm === 1000 ? raw : (raw * scalePm) / 1000;
  // Giant (gem): the attacker's damage and knockback scale (gemHitPm is 1000 without it).
  const gpm = gemHitPm(s, attacker);
  const scaledG = gpm === 1000 ? scaled : (scaled * gpm) / 1000;
  // Stone skin (gem): the victim takes less (gemSkinPm is 1000 without it).
  const skin = gemSkinPm(s, victim);
  return skin === 1000 ? scaledG : (scaledG * skin) / 1000;
}

/**
 * The single Arcade hit path (FUN-DESIGN 2.1): `source` (a projectile or melee entity) of ability `defIdx` hits
 * `victim` for `base` damage on behalf of `attacker`, whose multiplier and element apply. The damage is the Classic
 * `computeDamage` arithmetic, then the weather (FUN-DESIGN 2.14, `weatherDamage` of the attacker's element), then a fire
 * patch under a fire attacker (FUN-DESIGN 2.15, capped with the chart and weather at TERRAIN_CAP_PM of the plain hit), then the
 * attacker race's `damagePm` (FUN-DESIGN 2.13, `arcadeRaceNumbers`; not on a super; a trap takes it on its base, floored
 * at TRAP_HIT_FLOOR), then the elemental buffs (FUN-DESIGN 2.24: Ember x1.25 dealt, Stoneskin x0.8 taken), then the combo scale (FUN-DESIGN 2.4: `scalePm / 1000` by the hit's combo index; a hit on a free victim ends the team's live
 * combo and starts a new one). Emits `damage` (as Classic projectiles do) and
 * `hitConfirmed`, then hit-stop by strength, or the KO hit-stop when the hit empties the victim's HP. Then knockback by
 * strength and hit-stun with the juggle and stun caps (FUN-DESIGN 2.3; `recovered` follows the `hitStop` when a cap
 * ends the combo); a counter hit (victim in its own cast recovery) stuns one tier more. Last, both teams' hyper meters
 * gain from the health removed (FUN-DESIGN 2.5, `meterLevel` when a bar fills). The hit is the team's last confirm
 * (`confirmTick`, the dash cancel window of FUN-DESIGN 2.7). Guard and parry (FUN-DESIGN 2.8, arcade/guard.ts; never a
 * super): a parry window turns the hit into `parried` and the parry hit-stop (no damage, returns 0); a guarding victim
 * takes GUARD_CHIP_PM of the damage with `guarded` instead of `hitConfirmed`, no combo or confirm, the light knockback
 * and block-stun instead of hit-stun. `stopTicks` replaces the strength's hit-stop (a super's follow-up hits; a KO keeps
 * KO_HIT_STOP_TICKS). Returns the health removed.
 */
export function applyArcadeHit(
  world: SimWorld, sink: EventSink, source: number, attacker: number, victim: number, base: number, defIdx: number,
  dir: number, stopTicks?: number,
): number {
  const s = world.state;
  const team = s.team[source] ?? 0;
  const strength = defIdx === SUPER_DEF ? HitStrength.super : defIdx === CHARGE_DEF ? HitStrength.medium
    : isTrapDef(defIdx) ? HitStrength.medium : (HIT_STRENGTH[defIdx] ?? HitStrength.light);
  // Supers are unblockable (FUN-DESIGN 2.8).
  const sup = strength === HitStrength.super;
  // A grab (roster batch 3) beats Guard and Parry like a super.
  const rdef = riderDef(defIdx);
  const grab = rdef?.grab === true;
  // The point hero behind a partner's assist swing did not swing: a parry does not reach him. (A trap still stuns its planter.)
  const swung = s.kind[source] !== EntityKind.melee || s.owner[source] === attacker;
  if (!sup && !grab && parry(world, sink, source, attacker, victim, swung)) {
    spendKindled(s, attacker);
    hitStop(world, sink, source, PARRY_HIT_STOP_TICKS, HitStopCause.parry);
    return 0;
  }
  // Bubble guard (gem): a water fighter under it absorbs this hit whole (no damage, no stun); the bubble is spent.
  if (gemBubbleAbsorb(s, victim)) return 0;
  const guard = !sup && !grab && isGuarding(s, victim);
  if (guard) spendKindled(s, attacker);
  const cc = guard ? null : ccOnHit(world, sink, attacker, victim, base, sup);
  const counter = isCounterHit(s, victim);
  const combo = guard ? 1 : comboHit(world, sink, source, team, victim);
  const scalePm = guard ? GUARD_CHIP_PM : comboScalePm(combo, strength);
  const trap = isTrapDef(defIdx);
  const gpm = gemHitPm(s, attacker); // read before the HP write (Giant also scales the knockback below)
  const full = arcadeHitAmount(s, attacker, victim, base, defIdx, sup, cc === null ? 1000 : cc.bonusPm, scalePm);
  const amount = guard ? full : capSuperDamage(s, team, source, victim, combo, sup, full);
  const before = s.hp[victim] ?? 0;
  s.hp[victim] = before - amount;
  sink.emit(source, SimEventKind.damage, { target: victim, attacker, amount });
  if (guard) {
    sink.emit(source, SimEventKind.guarded, { target: victim, attacker, chip: amount });
  } else {
    addComboDamage(s, team, amount);
    s.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.confirmTick] = now(s) + 1;
    sink.emit(source, SimEventKind.hitConfirmed, {
      target: victim, attacker, ability: defIdx, strength, amount, scalePm, combo, dir, counter: counter ? 1 : 0,
    });
  }
  const ko = before > 0 && before - amount <= 0;
  const ticks = ko ? KO_HIT_STOP_TICKS : stopTicks ?? HIT_STOP_TICKS[strength];
  hitStop(world, sink, source, ticks, ko ? HitStopCause.ko : HitStopCause.hit);
  // Thorns (molten-hide): a melee hit that lands (not guarded, not a super) costs the attacker a little.
  if (!guard && !sup && s.kind[source] === EntityKind.melee) {
    const thorns = Math.min(thornsDamageOf(s, victim), s.hp[attacker] ?? 0); // a knocked-out attacker has none left to lose
    if (thorns > 0) {
      s.hp[attacker] = (s.hp[attacker] ?? 0) - thorns;
      sink.emit(source, SimEventKind.damage, { target: attacker, attacker: victim, amount: thorns });
    }
  }
  if (!guard && !sup && rdef !== undefined) applyWound(s, attacker, victim, rdef);
  if (!guard && !sup && rdef !== undefined) otRiders(world, sink, attacker, victim, defIdx);
  if (!guard) breakMending(world, sink, victim, strength);
  if (!guard) gemTidalSlow(world, attacker, victim);
  const rid = guard ? null : ccRiders(world, sink, source, attacker, victim, defIdx, sup);
  // Charge armour (SIM_VERSION 50): a charging victim takes the damage but is neither knocked back nor stunned, so the rush goes on.
  const armoured = !sup && chargeTick(s, victim) !== 0;
  if (!armoured && rid?.noKnockback !== true) {
    setKnockback(s, victim, Math.trunc((KNOCKBACK_Q4[guard ? HitStrength.light : strength] * gpm) / 1000), knockbackDir(s, source, victim, dir));
    // Corner pushback (SIM_VERSION 84): a close, plain hit from the team's fighter gives the wall-swallowed travel to the attacker.
    const af = s.flags[attacker] ?? 0;
    if (!sup && !trap && (af & EntityFlag.alive) !== 0 && (af & EntityFlag.benched) === 0 && s.kind[attacker] === EntityKind.character
      && Math.abs((s.x[attacker] ?? 0) + (s.w[attacker] ?? 0) / 2 - (s.x[victim] ?? 0) - (s.w[victim] ?? 0) / 2) <= CORNER_PUSH_RANGE_PX) {
      cornerPushback(world, attacker, victim);
    }
  }
  if (!guard && !armoured && rdef !== undefined) displaceVictim(s, victim, rdef.grab === true ? dir : knockbackDir(s, source, victim, dir), rdef, (dir + 4) & 7);
  if (!guard && !armoured) gemGustPull(s, attacker, victim); // Pulling gust (gem): after the knockback, so the pull wins
  const dealt = damageDealt(before, amount);
  const stun = defIdx === CHARGE_DEF ? CHARGE_STUN_TICKS
    : defIdx === TRAP_TUSK_DEF ? Math.min(TUSK_STUN_TICKS, COMBO_STUN_CAP_TICKS) : defIdx === TRAP_SPIKE_DEF ? TRAP_SPIKE_STUN_TICKS : defIdx === TRAP_URCHIN_DEF ? URCHIN_STUN_TICKS : (HIT_STUN[defIdx] ?? HIT_STUN_TICKS[strength]);
  if (!guard && defIdx !== SNAG_DEF) breakRootOnHit(s, sink, source, victim);
  if (guard) blockHit(world, sink, source, victim, dealt);
  else if (!armoured && defIdx !== TRAP_MAW_DEF && rid?.replaceStun !== true && (sup || forcedHitStun(s, victim) || !stunImmune(s, victim))) applyStun(world, sink, source, victim, counter ? Math.max(stun, HIT_STUN_TICKS[Math.min(strength + 1, 3)] ?? stun) : stun, sup);
  if (sup || isSuperShot(s, source)) holdRunThroughStun(s, victim); // a Super's box or icicle (flag experimentalRunStunBreak)
  meterOnHit(s, sink, source, team, victim, dealt);
  return dealt;
}
