import { MINION_AREA_HITS_ON } from '../../../data/arcade-minions';
import { TRAP_BOX_PX, TRAP_TRIGGER_PX, TrapKind, TrapReason } from '../../../data/arcade-traps';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, TRAP_STRIDE, TRAP_TABLE, TRAP_WORLD_MAX, TrapF, type SimState } from '../../state';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

/** How far past its own box a minion's touch reaches, on every side. A Cleanse reaches exactly as far. */
export const MINION_TOUCH_REACH_PX = TRAP_TRIGGER_PX;

/** True when the rectangle (`x`, `y`, `w`, `h`) overlaps the box of a minion at (`tx`, `ty`) grown by `reach` px on every side. */
export function minionBoxOverlaps(tx: number, ty: number, reach: number, x: number, y: number, w: number, h: number): boolean {
  return x < tx + TRAP_BOX_PX + reach && tx - reach < x + w && y < ty + TRAP_BOX_PX + reach && ty - reach < y + h;
}

/**
 * Area and Charge damage to minions (minion-charge-area-kills-dark-1223, live since SIM_VERSION 184): every armed minion of the team opposing `team` whose box
 * (grown by `reach` px; 0 for attacks) overlaps the rectangle (`x`, `y`, `w`, `h`) loses `damage` (whole number, at least 1) of its hp (the slot's `armAt` holds -hp) and ends
 * `broken` (`trapTriggered`) at 0. Own-team and unarmed minions are skipped; with no minion planted nothing changes.
 * Arcade only (a zero-length `arcade` array returns at once). Integer maths. Returns true when it hit at least one minion.
 * `mark` (an index in `arcade`, -1 none) holds one bit per trap slot: a marked slot is skipped and a hit one is marked (once-only area attacks).
 */
export function minionAreaHit(s: SimState, sink: EventSink, team: number, x: number, y: number, w: number, h: number, damage: number, reach = 0, mark = -1): boolean {
  const a = s.arcade;
  let hit = false;
  if (a.length === 0) return hit;
  for (let slot = 0; slot < TRAP_WORLD_MAX; slot++) {
    const b = slotBase(slot);
    if (a[b + TrapF.kind] !== TrapKind.minion || (a[b + TrapF.armAt] ?? 0) >= 0 || a[b + TrapF.team] === team) continue;
    const tx = a[b + TrapF.x] ?? 0;
    const ty = a[b + TrapF.y] ?? 0;
    if (!minionBoxOverlaps(tx, ty, reach, x, y, w, h) || (mark >= 0 && ((a[mark] ?? 0) & (1 << slot)) !== 0)) continue;
    if (mark >= 0) a[mark] = (a[mark] ?? 0) | (1 << slot);
    hit = true;
    const left = -(a[b + TrapF.armAt] ?? 0) - Math.max(1, Math.trunc(damage));
    if (left > 0) {
      a[b + TrapF.armAt] = -left;
      continue;
    }
    sink.emit(a[b + TrapF.owner] ?? 0, SimEventKind.trapTriggered, {
      slot, trap: TrapKind.minion, reason: TrapReason.broken, x: tx, y: ty, team: a[b + TrapF.team] ?? 0,
    });
    a.fill(0, b, b + TRAP_STRIDE);
  }
  return hit;
}

/**
 * Tidal Wave against minions, one tick of super entity `fx` (dark behind MINION_AREA_HITS_ON): each foe minion its box overlaps loses
 * `damage` once per wave. The slots already hit are bits in the wave entity's `rollMark` (unused by super entities, cleared with it).
 */
export function waveMinionHit(s: SimState, sink: EventSink, team: number, fx: number, damage: number, on: boolean = MINION_AREA_HITS_ON): void {
  if (on) minionAreaHit(s, sink, team, s.x[fx] ?? 0, s.y[fx] ?? 0, s.w[fx] ?? 0, s.h[fx] ?? 0, damage, 0, fx * ARCADE_E + ArcadeE.rollMark);
}

/** A trap burst of `team` against minions (dark behind MINION_AREA_HITS_ON): the `size` square centred on (`cx`, `cy`); one instant, so once. */
export function burstMinionHit(s: SimState, sink: EventSink, team: number, cx: number, cy: number, size: number, damage: number, on: boolean = MINION_AREA_HITS_ON): void {
  if (on) minionAreaHit(s, sink, team, cx - size / 2, cy - size / 2, size, size, damage);
}
