import {
  EMBER_FLUTTER_ENABLED, FLUTTER_BLAST_PX, FLUTTER_DAMAGE, FLUTTER_HALF_BLAST_PX, FLUTTER_HALF_DAMAGE, FLUTTER_OWNER, FLUTTER_STEP_PX,
  TRAP_BOX_PX, TrapKind, TrapReason,
} from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import { dir8FromSigns } from '../../../math/dir8';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { applyArcadeHit, TRAP_BOMB_DEF } from './hit';
import { isInvulnerable } from './stun';
import { blastCover } from './terrain';
import { burstMinionHit } from './trap-minion-area';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/** True when `id` is Fiara with the Ember Flutter flag `flutter` (default EMBER_FLUTTER_ENABLED) on and `kind` is the Fire Bomb. */
export function isFlutter(s: SimState, id: number, kind: number, flutter: boolean = EMBER_FLUTTER_ENABLED): boolean {
  return flutter && kind === TrapKind.fireBomb && CHARACTERS[s.defId[id] ?? 0]?.id === FLUTTER_OWNER;
}

/** Overlap of `foe`'s box with the square of side `size` centred on (`cx`, `cy`). */
function near(s: SimState, foe: number, cx: number, cy: number, size: number): boolean {
  const x = s.x[foe] ?? 0;
  const y = s.y[foe] ?? 0;
  const h = size / 2;
  return x < cx + h && cx - h < x + (s.w[foe] ?? 0) && y < cy + h && cy - h < y + (s.h[foe] ?? 0);
}

/** Ends the slot (`trapTriggered` with `reason`) and, when `foe` (-1: none) is in the `size` square, hits it for `dmg` unless cover blocks the blast. */
function burst(world: SimWorld, sink: EventSink, slot: number, foe: number, reason: number, size: number, dmg: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const owner = a[b + TrapF.owner] ?? 0;
  const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
  const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
  const team = a[b + TrapF.team] ?? 0;
  sink.emit(owner, SimEventKind.trapTriggered, { slot, trap: a[b + TrapF.kind] ?? 0, reason, x: a[b + TrapF.x] ?? 0, y: a[b + TrapF.y] ?? 0, team });
  a.fill(0, b, b + TRAP_STRIDE);
  burstMinionHit(s, sink, team, cx, cy, size, dmg); // dark (MINION_AREA_HITS_ON)
  if (foe < 0 || isInvulnerable(s, foe) || !near(s, foe, cx, cy, size) || blastCover(s, sink, owner, cx, cy, foe)) return;
  const dx = (s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - cx;
  const dy = (s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - cy;
  const d = dir8FromSigns(Math.abs(dx) * 2 <= Math.abs(dy) ? 0 : dx, Math.abs(dy) * 2 <= Math.abs(dx) ? 0 : dy);
  applyArcadeHit(world, sink, owner, owner, foe, dmg, TRAP_BOMB_DEF, d >= 0 ? d : team === 0 ? 0 : 4);
}

/**
 * One flutter tick (the caller routes only flutter slots here). Arming tick: emits `trapArmed`. Armed, in the fight: flutters up to
 * FLUTTER_STEP_PX per axis toward `foe` (integer maths, clamped to the arena); bursts (FLUTTER_DAMAGE, FLUTTER_BLAST_PX square) when the foe
 * touches that square (`overlap`) or on `endAt` (`timeout`).
 */
export function stepFlutter(world: SimWorld, sink: EventSink, slot: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const armAt = a[b + TrapF.armAt] ?? 0;
  if (g === armAt) sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapArmed, { slot, trap: a[b + TrapF.kind] ?? 0 });
  if (g < armAt || !inFight(s)) return;
  const foe = controlledId(world, 1 - (a[b + TrapF.team] ?? 0));
  const live = foe >= 0 && !isInvulnerable(s, foe) ? foe : -1;
  if (g >= (a[b + TrapF.endAt] ?? 0)) {
    burst(world, sink, slot, live, TrapReason.timeout, FLUTTER_BLAST_PX, FLUTTER_DAMAGE);
    return;
  }
  if (foe < 0) return;
  const ar = world.arena;
  const x = a[b + TrapF.x] ?? 0;
  const y = a[b + TrapF.y] ?? 0;
  const dx = Math.trunc((s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (x + TRAP_BOX_PX / 2));
  const dy = Math.trunc((s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (y + TRAP_BOX_PX / 2));
  a[b + TrapF.x] = Math.min(Math.max(x + Math.min(Math.max(dx, -FLUTTER_STEP_PX), FLUTTER_STEP_PX), ar.x), ar.x + ar.w - TRAP_BOX_PX);
  a[b + TrapF.y] = Math.min(Math.max(y + Math.min(Math.max(dy, -FLUTTER_STEP_PX), FLUTTER_STEP_PX), ar.y), ar.y + ar.h - TRAP_BOX_PX);
  if (live >= 0 && near(s, live, (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2, (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2, FLUTTER_BLAST_PX)) {
    burst(world, sink, slot, live, TrapReason.overlap, FLUTTER_BLAST_PX, FLUTTER_DAMAGE);
  }
}

/**
 * Shot `id` against every armed other-team flutter (Arcade only, called by the projectile pass): true when it overlaps one, the caller removes
 * the shot. The flutter pops (`broken`) with a half burst (FLUTTER_HALF_DAMAGE in FLUTTER_HALF_BLAST_PX) on the shot's owner. Emits `projectileBlocked`.
 */
export function flutterPops(world: SimWorld, sink: EventSink, id: number, flutter: boolean = EMBER_FLUTTER_ENABLED): boolean {
  if (!flutter) return false;
  const s = world.state;
  const a = s.arcade;
  const sx = s.x[id] ?? 0;
  const sy = s.y[id] ?? 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.fireBomb || (a[b + TrapF.armAt] ?? 0) < 0 || (a[b + TrapF.armAt] ?? 0) > now(s) || a[b + TrapF.team] === s.team[id]) continue;
    if (!isFlutter(s, a[b + TrapF.owner] ?? 0, TrapKind.fireBomb, flutter)) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(sx < tx + TRAP_BOX_PX && tx < sx + (s.w[id] ?? 0) && sy < ty + TRAP_BOX_PX && ty < sy + (s.h[id] ?? 0))) continue;
    sink.emit(id, SimEventKind.projectileBlocked, { x: sx, y: sy });
    burst(world, sink, slot, controlledId(world, 1 - (a[b + TrapF.team] ?? 0)), TrapReason.broken, FLUTTER_HALF_BLAST_PX, FLUTTER_HALF_DAMAGE);
    return true;
  }
  return false;
}

/**
 * A Water hero's shot (the caller checks `kindOf(owner) === 2`) against every armed other-team flutter (Arcade only): each one it overlaps ends
 * with `trapTriggered` reason `doused`, no burst and no damage, and the shot flies on (as with douseMoths). Runs before `flutterPops`.
 */
export function douseFlutters(s: SimState, sink: EventSink, team: number, x: number, y: number, w: number, h: number, flutter: boolean = EMBER_FLUTTER_ENABLED): void {
  if (!flutter) return;
  const a = s.arcade;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.fireBomb || (a[b + TrapF.armAt] ?? 0) < 0 || (a[b + TrapF.armAt] ?? 0) > now(s) || a[b + TrapF.team] === team) continue;
    if (!isFlutter(s, a[b + TrapF.owner] ?? 0, TrapKind.fireBomb, flutter)) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(x < tx + TRAP_BOX_PX && tx < x + w && y < ty + TRAP_BOX_PX && ty < y + h)) continue;
    sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, { slot, trap: a[b + TrapF.kind] ?? 0, reason: TrapReason.doused, x: tx, y: ty, team: a[b + TrapF.team] ?? 0 });
    a.fill(0, b, b + TRAP_STRIDE);
  }
}
