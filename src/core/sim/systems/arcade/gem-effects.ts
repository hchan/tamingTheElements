import {
  GEM_DOUBLE_PM, GEM_GIANT_HURTBOX_CAP_PM, GEM_GIANT_SCALE_PM, GEM_HOMING_STEP_PX, GEM_TIDAL_SLOW_PM, GEM_TIDAL_TICKS, GemFire, GemWater,
} from '../../../data/gems';
import { now } from '../../clock';
import { GemT, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { SUPER_BULLET } from '../ability-info';
import { applyTimedStatus, hasStatus, StatusId } from '../status';
import { controlledId } from '../movement';
import { gemPower, gemTeamIdx } from './gem-power';

/**
 * Fire and water gem effects (slice G2, docs/design/element-gems.md "Power-ups"). Every function is a no-op unless the gem
 * block exists (`GEMS_ON`) and the team's active power is the matching one of the stage element held by a fighter of that
 * element. All maths is integer permille or sign-steps; no trigonometry.
 */
const TB = gemTeamIdx;
export { gemPower };

const FIRE = 1;
const WATER = 2;

/** Giant: the hurtbox scale is `scalePm` capped (design: Size cap). */
export const GIANT_HURTBOX_PM = Math.min(GEM_GIANT_SCALE_PM, GEM_GIANT_HURTBOX_CAP_PM);

/** Damage and knockback scale (permille) of a hit by `attacker`: Giant, else 1000. */
export function gemHitPm(s: SimState, attacker: number): number {
  return gemPower(s, attacker, FIRE, GemFire.giant) ? GEM_GIANT_SCALE_PM : 1000;
}

/** Grows fighter `id` to the capped hurtbox scale, feet and centre kept; remembers it in the team's `grown` slot. */
export function growGiant(s: SimState, id: number, team: number): void {
  const w = s.w[id] ?? 0;
  const h = s.h[id] ?? 0;
  const nw = (w * GIANT_HURTBOX_PM) / 1000;
  const nh = (h * GIANT_HURTBOX_PM) / 1000;
  s.x[id] = (s.x[id] ?? 0) - (nw - w) / 2;
  s.y[id] = (s.y[id] ?? 0) - (nh - h);
  s.w[id] = nw;
  s.h[id] = nh;
  s.gems[TB(team, GemT.grown)] = id + 1;
}

/** True while fighter `id` is the one its team's Giant gem has grown. */
export function gemGrown(s: SimState, id: number): boolean {
  return (s.gems[TB(s.team[id] ?? 0, GemT.grown)] ?? 0) === id + 1;
}

/** Ends a team's power-up: gives a grown fighter its size back and clears the active kind, deadline and grown slot. */
export function endGemBuff(s: SimState, team: number): void {
  const grown = (s.gems[TB(team, GemT.grown)] ?? 0) - 1;
  if (grown >= 0) {
    const w = s.w[grown] ?? 0;
    const h = s.h[grown] ?? 0;
    const bw = (w * 1000) / GIANT_HURTBOX_PM;
    const bh = (h * 1000) / GIANT_HURTBOX_PM;
    s.x[grown] = (s.x[grown] ?? 0) + (w - bw) / 2;
    s.y[grown] = (s.y[grown] ?? 0) + (h - bh);
    s.w[grown] = bw;
    s.h[grown] = bh;
  }
  s.gems.fill(0, TB(team, GemT.active), TB(team, GemT.used));
}

/**
 * Double missile: a freshly spawned bullet of a fire fighter under it doubles its hit size and damage (hp holds damage). The wider
 * box stays at or past the arena's left and top (as `fireBlastStep` does), or the despawn test deletes a shot fired from that wall.
 */
export function gemOnSpawn(world: SimWorld, owner: number, bullet: number): void {
  const s = world.state;
  if (!gemPower(s, owner, FIRE, GemFire.doubleMissile)) return;
  const w = s.w[bullet] ?? 0;
  const h = s.h[bullet] ?? 0;
  const nw = (w * GEM_DOUBLE_PM) / 1000;
  const nh = (h * GEM_DOUBLE_PM) / 1000;
  s.x[bullet] = Math.max(world.arena.x, (s.x[bullet] ?? 0) - (nw - w) / 2);
  s.y[bullet] = Math.max(world.arena.y, (s.y[bullet] ?? 0) - (nh - h) / 2);
  s.px[bullet] = s.x[bullet] ?? 0;
  s.py[bullet] = s.y[bullet] ?? 0;
  s.w[bullet] = nw;
  s.h[bullet] = nh;
  s.hp[bullet] = ((s.hp[bullet] ?? 0) * GEM_DOUBLE_PM) / 1000;
}

const sign = (n: number): number => (n > 0 ? 1 : n < 0 ? -1 : 0);

/** Homing shot: one sign-step of the bullet's cross-axis speed toward the foe, never turning it back (speed capped at its own). */
export function gemHoming(world: SimWorld, bullet: number): void {
  const s = world.state;
  if (s.gems.length === 0 || (s.hitMask[bullet] ?? 0) === SUPER_BULLET) return;
  const owner = s.owner[bullet] ?? 0;
  if (!gemPower(s, owner, FIRE, GemFire.homing)) return;
  const foe = controlledId(world, 1 - (s.team[bullet] ?? 0));
  if (foe < 0) return;
  const vx = s.vx[bullet] ?? 0;
  const vy = s.vy[bullet] ?? 0;
  const dx = (s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (s.x[bullet] ?? 0) - (s.w[bullet] ?? 0) / 2;
  const dy = (s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (s.y[bullet] ?? 0) - (s.h[bullet] ?? 0) / 2;
  const cap = s.speed[bullet] ?? 0;
  // Sign-step toward the slope that meets the foe: below it speed up toward the foe, above it ease off (no overshoot).
  // The main axis is the faster one (a vertical shot stays vertical once its cross speed leaves 0; before SIM_VERSION 171 it was
  // read as horizontal after one step and its main axis eased to a crawl).
  if (vx !== 0 && Math.abs(vx) >= Math.abs(vy) && sign(dx) === sign(vx)) {
    const need = (dy * Math.abs(vx)) / Math.max(Math.abs(dx), 1);
    s.vy[bullet] = Math.max(-cap, Math.min(cap, vy + sign(need - vy) * GEM_HOMING_STEP_PX));
  } else if (vy !== 0 && Math.abs(vy) > Math.abs(vx) && sign(dy) === sign(vy)) {
    const need = (dx * Math.abs(vy)) / Math.max(Math.abs(dy), 1);
    s.vx[bullet] = Math.max(-cap, Math.min(cap, vx + sign(need - vx) * GEM_HOMING_STEP_PX));
  }
}

/** True while `victim` holds a bubble: the next hit, and every effect that rides on it, is absorbed. Ask before the hit. */
export const gemBubbled = (s: SimState, victim: number): boolean => gemPower(s, victim, WATER, GemWater.bubble);

/** Bubble guard: a water fighter under it absorbs one hit; true (and the bubble is spent) when `victim` absorbs this one. */
export function gemBubbleAbsorb(s: SimState, victim: number): boolean {
  if (!gemPower(s, victim, WATER, GemWater.bubble)) return false;
  s.gems[TB(s.team[victim] ?? 0, GemT.active)] = 0;
  return true;
}

/** Tidal slow: a hit by a water fighter under it slows the victim (no stacking on a tidal slow it already carries). */
export function gemTidalSlow(world: SimWorld, attacker: number, victim: number): void {
  const s = world.state;
  if (!gemPower(s, attacker, WATER, GemWater.tidal) || hasStatus(s, victim, StatusId.superSlow)) return;
  applyTimedStatus(world, victim, StatusId.superSlow, attacker, GEM_TIDAL_TICKS, -(Math.max(0, s.speed[victim] ?? 0) * GEM_TIDAL_SLOW_PM) / 1000);
}

/** True while a shard still ignores the foe it split off. */
export function shardGrace(s: SimState, bullet: number): boolean {
  return (s.hitMask[bullet] ?? 0) === SUPER_BULLET && now(s) < (s.expireTick[bullet] ?? 0);
}
