import {
  DEVIL_HP, DEVIL_LIFE_TICKS, DEVIL_OWNER, DEVIL_SHOVE_TICKS, DEVIL_STEP_PX, DEVIL_SWAY_PX, DUST_DEVIL_ENABLED, HitStrength, KNOCKBACK_Q4,
  TRAP_BOX_PX, TrapKind, TrapReason,
} from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { dir8FromSigns } from '../../../math/dir8';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { setKnockback } from './knockback';
import { isGuarding, isInvulnerable } from './stun';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/** True when `id` is Cyclonius with the Dust Devil flag `devil` (default DUST_DEVIL_ENABLED) on and `kind` is the Gust. */
export function isDevil(s: SimState, id: number, kind: number, devil: boolean = DUST_DEVIL_ENABLED): boolean {
  return devil && kind === TrapKind.gust && CHARACTERS[s.defId[id] ?? 0]?.id === DEVIL_OWNER;
}

function endDevil(s: SimState, sink: EventSink, slot: number, reason: number): void {
  const b = slotBase(slot);
  const a = s.arcade;
  sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, {
    slot, trap: a[b + TrapF.kind] ?? 0, reason, x: a[b + TrapF.x] ?? 0, y: a[b + TrapF.y] ?? 0, team: a[b + TrapF.team] ?? 0,
  });
  a.fill(0, b, b + TRAP_STRIDE);
}

const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

/**
 * One devil tick (the caller routes only devil slots here). Arming tick: emits `trapArmed`, hp -DEVIL_HP into `armAt`. Armed, in the fight:
 * ends on `endAt` (`timeout`); else drifts toward `foe` (integer maths, clamped to the arena) and, every DEVIL_SHOVE_TICKS ticks after
 * arming, shoves a touching, unguarded, vulnerable foe (light knockback, wall bounce re-enabled as the Gust does).
 */
export function stepDevil(world: SimWorld, sink: EventSink, slot: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const armAt = a[b + TrapF.armAt] ?? 0;
  if (armAt >= 0) {
    if (g < armAt) return;
    if (g === armAt) sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapArmed, { slot, trap: a[b + TrapF.kind] ?? 0 });
    a[b + TrapF.armAt] = -DEVIL_HP;
  }
  if (!inFight(s)) return;
  const end = a[b + TrapF.endAt] ?? 0;
  if (g >= end) {
    endDevil(s, sink, slot, TrapReason.timeout);
    return;
  }
  const foe = controlledId(world, 1 - (a[b + TrapF.team] ?? 0));
  if (foe < 0) return;
  const ar = world.arena;
  let x = a[b + TrapF.x] ?? 0;
  let y = a[b + TrapF.y] ?? 0;
  const dx = Math.trunc((s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (x + TRAP_BOX_PX / 2));
  const dy = Math.trunc((s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (y + TRAP_BOX_PX / 2));
  const sway = ((g >> 4) & 1) === 0 ? DEVIL_SWAY_PX : -DEVIL_SWAY_PX;
  x += Math.min(Math.max(dx, -DEVIL_STEP_PX), DEVIL_STEP_PX) + (Math.abs(dx) < Math.abs(dy) ? sway : 0);
  y += Math.min(Math.max(dy, -DEVIL_STEP_PX), DEVIL_STEP_PX) + (Math.abs(dx) >= Math.abs(dy) ? sway : 0);
  x = Math.min(Math.max(x, ar.x), ar.x + ar.w - TRAP_BOX_PX);
  y = Math.min(Math.max(y, ar.y), ar.y + ar.h - TRAP_BOX_PX);
  a[b + TrapF.x] = x;
  a[b + TrapF.y] = y;
  if ((end - DEVIL_LIFE_TICKS - g) % DEVIL_SHOVE_TICKS !== 0 || isInvulnerable(s, foe) || isGuarding(s, foe)) return;
  const fx = s.x[foe] ?? 0;
  const fy = s.y[foe] ?? 0;
  if (!(fx < x + TRAP_BOX_PX && x < fx + (s.w[foe] ?? 0) && fy < y + TRAP_BOX_PX && y < fy + (s.h[foe] ?? 0))) return;
  const d = dir8FromSigns(sign(dx), sign(dy));
  a[foe * ARCADE_E + ArcadeE.wallBounced] = 0;
  setKnockback(s, foe, KNOCKBACK_Q4[HitStrength.light], d >= 0 ? d : (a[b + TrapF.team] === 0 ? 0 : 4));
}

/**
 * Shot `id` against every armed other-team devil (Arcade only, called by the projectile pass): true when it overlaps one, the caller removes
 * the shot. The devil loses the shot's damage (its `hp`, at least 1, whole number) and dies (`broken`) at 0. Emits `projectileBlocked`.
 */
export function devilBlocks(s: SimState, sink: EventSink, id: number, devil: boolean = DUST_DEVIL_ENABLED): boolean {
  if (!devil) return false;
  const a = s.arcade;
  const sx = s.x[id] ?? 0;
  const sy = s.y[id] ?? 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.gust || (a[b + TrapF.armAt] ?? 0) >= 0 || a[b + TrapF.team] === s.team[id]) continue;
    if (!isDevil(s, a[b + TrapF.owner] ?? 0, TrapKind.gust, devil)) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(sx < tx + TRAP_BOX_PX && tx < sx + (s.w[id] ?? 0) && sy < ty + TRAP_BOX_PX && ty < sy + (s.h[id] ?? 0))) continue;
    sink.emit(id, SimEventKind.projectileBlocked, { x: sx, y: sy });
    const left = -(a[b + TrapF.armAt] ?? 0) - Math.max(1, Math.trunc(s.hp[id] ?? 0));
    if (left <= 0) endDevil(s, sink, slot, TrapReason.broken);
    else a[b + TrapF.armAt] = -left;
    return true;
  }
  return false;
}

/**
 * Melee `meleeId` (Arcade only, called by the melee pass) against every armed other-team devil its box touches. The devil loses the melee's
 * current damage (`hp`, at least 1, whole number) and dies (`broken`) at 0. The melee stays alive. A devil is hurt at most once per melee
 * entity: the melee's first hit tick plus one is kept in its `rollMark` (unused by melee entities, cleared when the entity is freed), so a
 * several-tick Hurricane counts once.
 */
export function devilMeleeHit(s: SimState, sink: EventSink, meleeId: number, devil: boolean = DUST_DEVIL_ENABLED): void {
  if (!devil || s.arcade.length === 0) return;
  const a = s.arcade;
  const mark = meleeId * ARCADE_E + ArcadeE.rollMark;
  const mx = s.x[meleeId] ?? 0;
  const my = s.y[meleeId] ?? 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.gust || (a[b + TrapF.armAt] ?? 0) >= 0 || a[b + TrapF.team] === s.team[meleeId]) continue;
    if (!isDevil(s, a[b + TrapF.owner] ?? 0, TrapKind.gust, devil)) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(mx < tx + TRAP_BOX_PX && tx < mx + (s.w[meleeId] ?? 0) && my < ty + TRAP_BOX_PX && ty < my + (s.h[meleeId] ?? 0))) continue;
    if ((a[mark] ?? 0) !== 0) return;
    a[mark] = now(s) + 1;
    const left = -(a[b + TrapF.armAt] ?? 0) - Math.max(1, Math.trunc(s.hp[meleeId] ?? 0));
    if (left <= 0) endDevil(s, sink, slot, TrapReason.broken);
    else a[b + TrapF.armAt] = -left;
    return;
  }
}
