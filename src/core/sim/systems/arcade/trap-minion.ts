import { MINIONS_DEFAULT, type MinionRow } from '../../../data/arcade-minions';
import { TRAP_BOX_PX, TRAP_TRIGGER_PX, TrapKind, TrapReason } from '../../../data/arcade-traps';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, EntityFlag, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { dir8FromSigns } from '../../../math/dir8';
import { controlledId } from '../movement';
import { applyArcadeHit, TRAP_BOMB_DEF } from './hit';
import { isInvulnerable } from './stun';
import { minionRowOf } from './trap-minion-row';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

export { minionRowOf };

/**
 * Pure strike rhythm (called by stepMinion): true on every `row.strikeEvery`-th tick after `armTick`, never on the arming
 * tick itself and never for a row with no strike interval or no damage.
 */
export function minionStrikeDue(armTick: number, nowTick: number, row: MinionRow | undefined): boolean {
  if (!row || row.strikeEvery <= 0 || row.damage <= 0) return false;
  const since = nowTick - armTick;
  return since > 0 && since % row.strikeEvery === 0;
}

/** Ends the slot (`trapTriggered` with `reason`, sourceId the owner) and zeroes it. */
function end(s: SimState, sink: EventSink, slot: number, reason: number): void {
  const b = slotBase(slot);
  const a = s.arcade;
  sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, {
    slot, trap: a[b + TrapF.kind] ?? 0, reason, x: a[b + TrapF.x] ?? 0, y: a[b + TrapF.y] ?? 0, team: a[b + TrapF.team] ?? 0,
  });
  a.fill(0, b, b + TRAP_STRIDE);
}

/**
 * One minion tick (the caller routes only `TrapKind.minion` slots here). In order: the owner at 0 hp ends it (`doused`); on the arming
 * tick it emits `trapArmed`; before arming or outside the fight it stops; at `endAt` it ends (`timeout`); else, when its row's `chase`
 * is on, it steps up to `stepPx` per axis toward the foe's centre (integer maths, clamped to the arena). Then `strikeFoe` applies the touch strike. On the arming tick `armAt` becomes -hp (row hp, 1 when the row is missing).
 */
export function stepMinion(world: SimWorld, sink: EventSink, slot: number, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const g = now(s);
  const owner = a[b + TrapF.owner] ?? 0;
  if ((s.hp[owner] ?? 0) <= 0) {
    end(s, sink, slot, TrapReason.doused);
    return;
  }
  const armAt = a[b + TrapF.armAt] ?? 0;
  if (armAt >= 0) {
    if (g < armAt) return;
    if (g === armAt) sink.emit(owner, SimEventKind.trapArmed, { slot, trap: TrapKind.minion });
    // Armed: the slot's armAt now holds -hp (as stepShell does), so shots and swings can wear it down.
    a[b + TrapF.armAt] = -Math.max(1, minionRowOf(s, owner, minions)?.hp ?? 1);
  }
  if (!inFight(s)) return;
  if (g >= (a[b + TrapF.endAt] ?? 0)) {
    end(s, sink, slot, TrapReason.timeout);
    return;
  }
  const row = minionRowOf(s, owner, minions);
  const foe = controlledId(world, 1 - (a[b + TrapF.team] ?? 0));
  if (foe < 0 || !row) return;
  if (row.chase !== 0) chaseFoe(world, slot, row, foe);
  strikeFoe(world, sink, slot, row, foe, owner);
}

/** Steps the minion in `slot` up to `row.stepPx` per axis toward `foe`'s centre (integer maths), clamped to the arena. */
function chaseFoe(world: SimWorld, slot: number, row: MinionRow, foe: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  const ar = world.arena;
  const x = a[b + TrapF.x] ?? 0;
  const y = a[b + TrapF.y] ?? 0;
  const dx = Math.trunc((s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (x + TRAP_BOX_PX / 2));
  const dy = Math.trunc((s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (y + TRAP_BOX_PX / 2));
  a[b + TrapF.x] = Math.min(Math.max(x + Math.min(Math.max(dx, -row.stepPx), row.stepPx), ar.x), ar.x + ar.w - TRAP_BOX_PX);
  a[b + TrapF.y] = Math.min(Math.max(y + Math.min(Math.max(dy, -row.stepPx), row.stepPx), ar.y), ar.y + ar.h - TRAP_BOX_PX);
}

/**
 * Touch strike: on each `strikeEvery`-th tick after arming (the arming tick is `endAt - row.life`) a foe whose box overlaps the minion's
 * box inflated by TRAP_TRIGGER_PX takes `row.damage` through the same hit path as the Ember Moth (invulnerable foes are skipped);
 * a `steal` row moves that hp to the owner instead (`stealHp`).
 */
function strikeFoe(world: SimWorld, sink: EventSink, slot: number, row: MinionRow, foe: number, owner: number): void {
  const s = world.state;
  const a = s.arcade;
  const b = slotBase(slot);
  if (!minionStrikeDue((a[b + TrapF.endAt] ?? 0) - row.life, now(s), row) || isInvulnerable(s, foe)) return;
  const cx = (a[b + TrapF.x] ?? 0) + TRAP_BOX_PX / 2;
  const cy = (a[b + TrapF.y] ?? 0) + TRAP_BOX_PX / 2;
  const half = (TRAP_BOX_PX + 2 * TRAP_TRIGGER_PX) / 2;
  const fx = s.x[foe] ?? 0;
  const fy = s.y[foe] ?? 0;
  if (!(fx < cx + half && cx - half < fx + (s.w[foe] ?? 0) && fy < cy + half && cy - half < fy + (s.h[foe] ?? 0))) return;
  if (row.steal !== 0) {
    stealHp(s, foe, owner, row.damage);
    return;
  }
  const dx = fx + (s.w[foe] ?? 0) / 2 - cx;
  const dy = fy + (s.h[foe] ?? 0) / 2 - cy;
  const d = dir8FromSigns(Math.abs(dx) * 2 <= Math.abs(dy) ? 0 : dx, Math.abs(dy) * 2 <= Math.abs(dx) ? 0 : dy);
  applyArcadeHit(world, sink, owner, owner, foe, row.damage, TRAP_BOMB_DEF, d >= 0 ? d : (a[b + TrapF.team] ?? 0) === 0 ? 0 : 4);
}

/**
 * Moves up to `amount` hp from `foe` to `owner`: no hit, no stun, no event, and the foe keeps at least 1 hp. The owner gains only up to
 * maxHp (restCap while benched, as the other heals do) and never loses hp here; what does not fit is lost.
 */
function stealHp(s: SimState, foe: number, owner: number, amount: number): void {
  const took = Math.min(amount, (s.hp[foe] ?? 0) - 1);
  if (took <= 0) return;
  s.hp[foe] = (s.hp[foe] ?? 0) - took;
  const max = s.maxHp[owner] ?? 0;
  const cap = ((s.flags[owner] ?? 0) & EntityFlag.benched) !== 0 ? Math.min(s.restCap[owner] ?? 0, max) : max;
  const hp = s.hp[owner] ?? 0;
  s.hp[owner] = Math.max(hp, Math.min(hp + took, cap));
}

/** Takes `damage` (whole number, at least 1) off the armed minion in `slot`; ends it `broken` at 0. */
function hurt(s: SimState, sink: EventSink, slot: number, damage: number): void {
  const b = slotBase(slot);
  const left = -(s.arcade[b + TrapF.armAt] ?? 0) - Math.max(1, Math.trunc(damage));
  if (left <= 0) end(s, sink, slot, TrapReason.broken);
  else s.arcade[b + TrapF.armAt] = -left;
}

/** True when `slot` holds a live (armed) minion of the team opposing `team`. */
function liveFoeMinion(s: SimState, slot: number, team: number): boolean {
  const b = slotBase(slot);
  return s.arcade[b + TrapF.kind] === TrapKind.minion && (s.arcade[b + TrapF.armAt] ?? 0) < 0 && s.arcade[b + TrapF.team] !== team;
}

/**
 * Shot `id` against every armed other-team minion (Arcade only, called by the projectile pass): true when it overlaps one, the caller
 * removes the shot. The minion loses the shot's damage (at least 1, whole number) and breaks at 0. Emits `projectileBlocked`.
 */
export function minionBlocks(s: SimState, sink: EventSink, id: number): boolean {
  if (s.arcade.length === 0) return false;
  const sx = s.x[id] ?? 0;
  const sy = s.y[id] ?? 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    if (!liveFoeMinion(s, slot, s.team[id] ?? 0)) continue;
    const b = slotBase(slot);
    const tx = s.arcade[b + TrapF.x] ?? 0;
    const ty = s.arcade[b + TrapF.y] ?? 0;
    if (!(sx < tx + TRAP_BOX_PX && tx < sx + (s.w[id] ?? 0) && sy < ty + TRAP_BOX_PX && ty < sy + (s.h[id] ?? 0))) continue;
    sink.emit(id, SimEventKind.projectileBlocked, { x: sx, y: sy });
    hurt(s, sink, slot, s.hp[id] ?? 0);
    return true;
  }
  return false;
}

/**
 * Melee `meleeId` (Arcade only, called by the melee pass) against every armed other-team minion its box touches. The minion loses the
 * melee's damage once per melee entity (the first hit tick plus one is kept in its `rollMark`) and breaks at 0. The melee stays alive.
 */
export function minionMeleeHit(s: SimState, sink: EventSink, meleeId: number): void {
  if (s.arcade.length === 0) return;
  const a = s.arcade;
  const mark = meleeId * ARCADE_E + ArcadeE.rollMark;
  const mx = s.x[meleeId] ?? 0;
  const my = s.y[meleeId] ?? 0;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    if (!liveFoeMinion(s, slot, s.team[meleeId] ?? 0)) continue;
    const b = slotBase(slot);
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!(mx < tx + TRAP_BOX_PX && tx < mx + (s.w[meleeId] ?? 0) && my < ty + TRAP_BOX_PX && ty < my + (s.h[meleeId] ?? 0))) continue;
    if ((a[mark] ?? 0) !== 0) return;
    a[mark] = now(s) + 1;
    hurt(s, sink, slot, s.hp[meleeId] ?? 0);
    return;
  }
}
