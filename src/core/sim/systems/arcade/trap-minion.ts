import { MINIONS_DEFAULT } from '../../../data/arcade-minions';
import { TRAP_BOX_PX, TrapKind, TrapReason } from '../../../data/arcade-traps';
import { inFight, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_WORLD_BASE, TRAP_STRIDE, TRAP_TABLE, TrapF, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { controlledId } from '../movement';
import { minionRowOf } from './trap-minion-row';

const slotBase = (slot: number): number => ARCADE_WORLD_BASE + TRAP_TABLE + slot * TRAP_STRIDE;

export { minionRowOf };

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
 * is on, it steps up to `stepPx` per axis toward the foe's centre (integer maths, clamped to the arena). It deals no damage yet.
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
  if (g === armAt) sink.emit(owner, SimEventKind.trapArmed, { slot, trap: TrapKind.minion });
  if (g < armAt || !inFight(s)) return;
  if (g >= (a[b + TrapF.endAt] ?? 0)) {
    end(s, sink, slot, TrapReason.timeout);
    return;
  }
  const row = minionRowOf(s, owner, minions);
  const foe = controlledId(world, 1 - (a[b + TrapF.team] ?? 0));
  if (foe < 0 || !row || row.chase === 0) return;
  const ar = world.arena;
  const x = a[b + TrapF.x] ?? 0;
  const y = a[b + TrapF.y] ?? 0;
  const dx = Math.trunc((s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2 - (x + TRAP_BOX_PX / 2));
  const dy = Math.trunc((s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2 - (y + TRAP_BOX_PX / 2));
  a[b + TrapF.x] = Math.min(Math.max(x + Math.min(Math.max(dx, -row.stepPx), row.stepPx), ar.x), ar.x + ar.w - TRAP_BOX_PX);
  a[b + TrapF.y] = Math.min(Math.max(y + Math.min(Math.max(dy, -row.stepPx), row.stepPx), ar.y), ar.y + ar.h - TRAP_BOX_PX);
}
